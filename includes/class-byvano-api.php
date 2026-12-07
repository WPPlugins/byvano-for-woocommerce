<?php
/**
 * Low-level HTTP helpers shared by the plugin's API callers.
 *
 * Everything goes through the WordPress HTTP API (wp_remote_request). The only
 * place a cURL option is touched directly is the documented streaming upload
 * below, and it is applied through the core `http_api_curl` action.
 *
 * @package Byvano_For_WooCommerce
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * HTTP helpers.
 */
class Byvano_API {

	/**
	 * Largest file that may be sent with the in-memory fallback, in bytes.
	 */
	const MEMORY_FALLBACK_MAX = 20971520; // 20 MB.

	/**
	 * User agent sent with every request.
	 *
	 * @return string
	 */
	public static function user_agent() {
		return 'Byvano-WooCommerce/' . BYVANO_VERSION . '; ' . home_url();
	}

	/**
	 * Whether the WordPress HTTP API will use cURL and can stream a file.
	 *
	 * @return bool
	 */
	public static function can_stream() {
		return function_exists( 'curl_init' ) && function_exists( 'curl_exec' ) && class_exists( 'CURLFile' );
	}

	/**
	 * Largest file this site can forward to Byvano, in bytes.
	 *
	 * With cURL the file is streamed from disk, so only the PHP upload limit
	 * applies. Without cURL the body is assembled in memory and the file is
	 * capped at MEMORY_FALLBACK_MAX (and at a third of the PHP memory limit).
	 *
	 * @param int $ceiling Upper bound imposed by Byvano for this kind of file.
	 * @return int
	 */
	public static function max_upload_bytes( $ceiling ) {
		$ceiling = (int) $ceiling;
		$limit   = (int) wp_max_upload_size();

		if ( $limit <= 0 ) {
			$limit = $ceiling;
		}

		if ( ! self::can_stream() ) {
			$limit  = min( $limit, self::MEMORY_FALLBACK_MAX );
			$memory = (int) wp_convert_hr_to_bytes( (string) ini_get( 'memory_limit' ) );

			if ( $memory > 0 ) {
				$limit = min( $limit, (int) floor( $memory / 3 ) );
			}
		}

		return max( MB_IN_BYTES, min( $ceiling, $limit ) );
	}

	/**
	 * POST one local file to Byvano as multipart/form-data.
	 *
	 * The request is made with wp_remote_post(). When cURL is the transport the
	 * file is streamed from disk: an `http_api_curl` action, added for this one
	 * request and removed straight after, hands cURL a CURLFile so PHP never
	 * holds the whole video in memory. When cURL is not the transport the hook
	 * never fires, and files up to MEMORY_FALLBACK_MAX are sent with a body
	 * assembled in memory instead; larger files return a clear error.
	 *
	 * @param string $url       Full request URL.
	 * @param string $file_path Absolute path of the local file.
	 * @param string $field     Multipart field name for the file.
	 * @param string $filename  File name to report to the server.
	 * @param string $mime      MIME type of the file.
	 * @param array  $fields    Extra scalar form fields (name => value).
	 * @param array  $headers   Extra request headers. Do not pass Content-Type.
	 * @param int    $timeout   Timeout in seconds.
	 * @return array|\WP_Error  { code: int, body: string, data: array|null }
	 */
	public static function post_file( $url, $file_path, $field, $filename, $mime, $fields = array(), $headers = array(), $timeout = 300 ) {
		if ( ! is_string( $file_path ) || '' === $file_path || ! is_readable( $file_path ) ) {
			return new \WP_Error( 'byvano_upload_unreadable', __( 'Could not read the uploaded file.', 'byvano-for-woocommerce' ) );
		}

		$filename = sanitize_file_name( $filename );
		$field    = preg_replace( '/[^A-Za-z0-9_\-]/', '', (string) $field );
		$clean    = array();

		foreach ( (array) $fields as $name => $value ) {
			if ( is_scalar( $value ) ) {
				$clean[ preg_replace( '/[^A-Za-z0-9_\-]/', '', (string) $name ) ] = (string) $value;
			}
		}

		$headers = array_merge(
			array(
				'Accept'     => 'application/json',
				'User-Agent' => self::user_agent(),
			),
			(array) $headers
		);
		unset( $headers['Content-Type'], $headers['content-type'] );

		$response = null;

		if ( self::can_stream() ) {
			$streamed = false;

			/*
			 * Streaming upload. The WordPress HTTP API has no way to send a
			 * file without loading it into a string, so for this single request
			 * the request body is replaced on the cURL handle with a CURLFile.
			 * cURL then reads the file from disk in chunks and writes the
			 * multipart Content-Type header itself.
			 */
			$hook = static function ( $handle, $parsed_args, $request_url ) use ( $url, $file_path, $mime, $filename, $field, $clean, &$streamed ) {
				if ( $request_url !== $url || empty( $parsed_args['_byvano_stream'] ) ) {
					return;
				}

				$post           = $clean;
				$post[ $field ] = new \CURLFile( $file_path, $mime, $filename );

				// phpcs:ignore WordPress.WP.AlternativeFunctions.curl_curl_setopt -- Runs inside the core http_api_curl action on a handle created by the WordPress HTTP API; needed to stream a large file instead of reading it into memory.
				curl_setopt( $handle, CURLOPT_POSTFIELDS, $post );
				$streamed = true;
			};

			add_action( 'http_api_curl', $hook, 10, 3 );

			$response = wp_remote_post(
				$url,
				array(
					'timeout'        => $timeout,
					'redirection'    => 0,
					'headers'        => $headers,
					'body'           => '',
					'_byvano_stream' => true,
				)
			);

			remove_action( 'http_api_curl', $hook, 10 );

			if ( ! $streamed ) {
				// cURL was not the transport after all; use the fallback below.
				$response = null;
			}
		}

		if ( null === $response ) {
			$size = (int) filesize( $file_path );

			if ( $size > self::MEMORY_FALLBACK_MAX ) {
				return new \WP_Error(
					'byvano_upload_too_large',
					sprintf(
						/* translators: %s: maximum file size, e.g. "20 MB". */
						__( 'This server cannot stream uploads (the PHP cURL extension is not available), so files are limited to %s. Upload this file from your Byvano dashboard instead.', 'byvano-for-woocommerce' ),
						size_format( self::MEMORY_FALLBACK_MAX )
					)
				);
			}

			// phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents -- Local file, size-capped above; only used when cURL streaming is unavailable.
			$contents = file_get_contents( $file_path );

			if ( false === $contents ) {
				return new \WP_Error( 'byvano_upload_unreadable', __( 'Could not read the uploaded file.', 'byvano-for-woocommerce' ) );
			}

			$boundary = 'byvano' . wp_generate_password( 24, false );
			$body     = '';

			foreach ( $clean as $name => $value ) {
				$body .= '--' . $boundary . "\r\n";
				$body .= 'Content-Disposition: form-data; name="' . $name . '"' . "\r\n\r\n";
				$body .= $value . "\r\n";
			}

			$body .= '--' . $boundary . "\r\n";
			$body .= 'Content-Disposition: form-data; name="' . $field . '"; filename="' . str_replace( '"', '', $filename ) . '"' . "\r\n";
			$body .= 'Content-Type: ' . $mime . "\r\n\r\n";
			$body .= $contents . "\r\n";
			$body .= '--' . $boundary . '--' . "\r\n";

			unset( $contents );

			$headers['Content-Type'] = 'multipart/form-data; boundary=' . $boundary;

			$response = wp_remote_post(
				$url,
				array(
					'timeout'     => $timeout,
					'redirection' => 0,
					'headers'     => $headers,
					'body'        => $body,
				)
			);

			unset( $body );
		}

		if ( is_wp_error( $response ) ) {
			return $response;
		}

		$raw  = (string) wp_remote_retrieve_body( $response );
		$data = json_decode( $raw, true );

		return array(
			'code' => (int) wp_remote_retrieve_response_code( $response ),
			'body' => $raw,
			'data' => is_array( $data ) ? $data : null,
		);
	}
}
