<?php
/**
 * Social Scheduler tab.
 *
 * Registers a strict, allow-listed AJAX proxy to the Byvano public API
 * (/api/v1/**), a separate multipart handler for media-library uploads, and
 * the markup + assets for the Scheduler tab. The API key never reaches the
 * browser: every call is made server side with the stored key.
 *
 * @package Byvano_For_WooCommerce
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Scheduler controller.
 */
class Byvano_Scheduler {

	/**
	 * Largest request body the proxy forwards, in bytes.
	 */
	const MAX_BODY_BYTES = 262144;

	/**
	 * Largest media file the Byvano media library accepts, in bytes.
	 */
	const MEDIA_CEILING = 524288000; // 500 MB (video). Images are limited to 100 MB by Byvano.

	/**
	 * Largest image the Byvano media library accepts, in bytes.
	 */
	const IMAGE_CEILING = 104857600; // 100 MB.

	/**
	 * Largest CSV file accepted for bulk import, in bytes.
	 */
	const CSV_CEILING = 5242880; // 5 MB.

	/**
	 * Register AJAX actions.
	 */
	public static function init() {
		add_action( 'wp_ajax_byvano_api', array( __CLASS__, 'ajax_api' ) );
		add_action( 'wp_ajax_byvano_api_upload', array( __CLASS__, 'ajax_api_upload' ) );
		add_action( 'wp_ajax_byvano_api_import', array( __CLASS__, 'ajax_api_import' ) );
		add_action( 'wp_ajax_byvano_import_template', array( __CLASS__, 'ajax_import_template' ) );
	}

	/**
	 * Routes the proxy may call: array( METHOD, regex on the path below /api/v1 ).
	 *
	 * Anything that does not match one of these pairs exactly is rejected.
	 *
	 * @return array
	 */
	private static function allowed_routes() {
		$id = '[A-Za-z0-9_-]{1,64}';

		return array(
			array( 'GET', '#^posts$#' ),
			array( 'POST', '#^posts$#' ),
			array( 'GET', '#^posts/' . $id . '$#' ),
			array( 'PATCH', '#^posts/' . $id . '$#' ),
			array( 'DELETE', '#^posts/' . $id . '$#' ),
			array( 'POST', '#^posts/' . $id . '/publish$#' ),
			array( 'POST', '#^posts/' . $id . '/schedule$#' ),
			array( 'GET', '#^jobs$#' ),
			array( 'GET', '#^platforms$#' ),
			array( 'GET', '#^accounts$#' ),
			array( 'GET', '#^accounts/select$#' ),
			array( 'POST', '#^accounts/select$#' ),
			array( 'PATCH', '#^accounts/(?!select$)' . $id . '$#' ),
			array( 'DELETE', '#^accounts/(?!select$)' . $id . '$#' ),
			array( 'GET', '#^media$#' ),
			array( 'GET', '#^media/folders$#' ),
			array( 'POST', '#^media/folders$#' ),
			array( 'PATCH', '#^media/folders/' . $id . '$#' ),
			array( 'DELETE', '#^media/folders/' . $id . '$#' ),
			array( 'GET', '#^media/(?!(?:folders|upload|import|export|posters|delete)$)' . $id . '$#' ),
			array( 'PATCH', '#^media/(?!(?:folders|upload|import|export|posters|delete)$)' . $id . '$#' ),
			array( 'DELETE', '#^media/(?!(?:folders|upload|import|export|posters|delete)$)' . $id . '$#' ),
			array( 'GET', '#^media/import$#' ),
			array( 'PUT', '#^media/import$#' ),
			array( 'GET', '#^accounts/(?!select$)' . $id . '/tiktok-creator$#' ),
			array( 'GET', '#^usage$#' ),
			array( 'GET', '#^ai/generate$#' ),
			array( 'POST', '#^ai/generate$#' ),
			array( 'GET', '#^analytics$#' ),
			array( 'GET', '#^analytics/overview$#' ),
			array( 'GET', '#^analytics/posts$#' ),
			array( 'GET', '#^analytics/hashtags$#' ),
			array( 'GET', '#^settings$#' ),
			array( 'PATCH', '#^settings$#' ),
			array( 'POST', '#^woocommerce/social-connect$#' ),
		);
	}

	/**
	 * Query-string keys the proxy forwards.
	 *
	 * @return array
	 */
	private static function allowed_query_keys() {
		return array(
			'status',
			'platform',
			'from',
			'to',
			'search',
			'page',
			'limit',
			'sort',
			'postId',
			'folderId',
			'kind',
			'favorites',
			'accountId',
			'type',
			'refresh',
			'cancel',
			'batch',
			'history',
			'tags',
			'tz',
		);
	}

	/**
	 * Whether a method + path pair is on the allow-list.
	 *
	 * @param string $method HTTP method, upper case.
	 * @param string $path   Path below /api/v1, no leading slash.
	 * @return bool
	 */
	private static function is_allowed( $method, $path ) {
		if ( '' === $path || strlen( $path ) > 160 ) {
			return false;
		}

		// No traversal, no schemes, no query/fragment, no encoded characters.
		if ( false !== strpos( $path, '..' ) || false !== strpos( $path, '//' ) || preg_match( '/[:?#%\\\\\s]/', $path ) ) {
			return false;
		}

		if ( ! preg_match( '#^[A-Za-z0-9_/-]+$#', $path ) ) {
			return false;
		}

		foreach ( self::allowed_routes() as $route ) {
			if ( $route[0] === $method && 1 === preg_match( $route[1], $path ) ) {
				return true;
			}
		}

		return false;
	}

	/**
	 * Turn an upstream response into the JSON this plugin's scripts read.
	 *
	 * Always answers with HTTP 200 so the browser reads the JSON envelope; the
	 * upstream status travels inside it.
	 *
	 * @param int        $code        Upstream HTTP status.
	 * @param array|null $data        Decoded upstream body.
	 * @param int        $retry_after Seconds from a Retry-After header, or 0.
	 */
	private static function respond( $code, $data, $retry_after = 0 ) {
		if ( $code >= 200 && $code < 300 && ! is_array( $data ) && 204 !== $code ) {
			wp_send_json_error(
				array(
					'status'  => $code,
					'code'    => 'unreadable',
					'message' => __( 'Byvano sent a response this plugin could not read. Check Posts before trying again.', 'byvano-for-woocommerce' ),
				)
			);
		}

		if ( $code >= 200 && $code < 300 ) {
			wp_send_json_success(
				array(
					'status' => $code,
					'body'   => is_array( $data ) ? $data : array(),
				)
			);
		}

		$payload = array(
			'status' => $code,
			'body'   => is_array( $data ) ? $data : null,
		);

		if ( is_array( $data ) && ! empty( $data['error'] ) && is_string( $data['error'] ) ) {
			$payload['message'] = sanitize_text_field( $data['error'] );
		} else {
			$payload['message'] = sprintf(
				/* translators: %d: HTTP status code. */
				__( 'Byvano returned an error (HTTP %d).', 'byvano-for-woocommerce' ),
				$code
			);
		}

		if ( 403 === $code && is_array( $data ) && ! empty( $data['requiredScope'] ) ) {
			$payload['code']    = 'insufficient_scope';
			$payload['scope']   = sanitize_text_field( is_scalar( $data['requiredScope'] ) ? (string) $data['requiredScope'] : '' );
			$payload['message'] = sprintf(
				/* translators: %s: name of the missing API permission, e.g. "accounts:write". */
				__( 'Your API key does not include the "%s" permission. Create a new key with it in your Byvano dashboard and paste it in Settings.', 'byvano-for-woocommerce' ),
				$payload['scope']
			);
		} elseif ( 401 === $code ) {
			$payload['code']    = 'unauthorized';
			$payload['message'] = __( 'Your API key was rejected. Generate a new key in your Byvano dashboard and reconnect.', 'byvano-for-woocommerce' );
		} elseif ( 429 === $code ) {
			$payload['code']    = 'rate_limited';
			$payload['message'] = $retry_after > 0
				? sprintf(
					/* translators: %d: number of seconds. */
					__( 'Byvano is rate limiting this site. Try again in %d seconds.', 'byvano-for-woocommerce' ),
					$retry_after
				)
				: __( 'Byvano is rate limiting this site. Please wait a moment and try again.', 'byvano-for-woocommerce' );
		}

		wp_send_json_error( $payload );
	}

	/**
	 * Seconds to wait for one API call.
	 *
	 * Publishing, AI drafts and applying a bulk import can take longer than a
	 * normal read; giving up early would invite a duplicate second attempt.
	 *
	 * @param string $method HTTP method.
	 * @param string $path   Path below /api/v1.
	 * @return int
	 */
	private static function timeout_for( $method, $path ) {
		if ( 'PUT' === $method && 'media/import' === $path ) {
			return 300;
		}

		if ( 'ai/generate' === $path ) {
			return 120;
		}

		if ( ( 'POST' === $method && 'posts' === $path ) || '/publish' === substr( $path, -8 ) ) {
			return 90;
		}

		return 30;
	}

	/**
	 * Headers that authenticate a request to the Byvano API.
	 *
	 * @param string $api_key Stored API key.
	 * @return array
	 */
	private static function auth_headers( $api_key ) {
		return array(
			'Authorization' => 'Bearer ' . $api_key,
			'X-Api-Key'     => $api_key,
			'Accept'        => 'application/json',
			'User-Agent'    => Byvano_API::user_agent(),
		);
	}

	/**
	 * AJAX: generic allow-listed proxy to /api/v1.
	 */
	public static function ajax_api() {
		check_ajax_referer( 'byvano_admin', 'nonce' );
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_send_json_error(
				array(
					'status'  => 403,
					'message' => __( 'Insufficient permissions.', 'byvano-for-woocommerce' ),
				)
			);
		}

		$method = isset( $_POST['method'] ) ? strtoupper( sanitize_key( wp_unslash( $_POST['method'] ) ) ) : 'GET';
		$path   = isset( $_POST['path'] ) ? trim( sanitize_text_field( wp_unslash( $_POST['path'] ) ), '/' ) : '';

		if ( ! in_array( $method, array( 'GET', 'POST', 'PUT', 'PATCH', 'DELETE' ), true ) || ! self::is_allowed( $method, $path ) ) {
			wp_send_json_error(
				array(
					'status'  => 400,
					'code'    => 'not_allowed',
					'message' => __( 'That request is not allowed.', 'byvano-for-woocommerce' ),
				)
			);
		}

		$api_key = Byvano_Settings::api_key();

		if ( '' === $api_key ) {
			wp_send_json_error(
				array(
					'status'  => 401,
					'code'    => 'unauthorized',
					'message' => __( 'No API key is saved for this site yet.', 'byvano-for-woocommerce' ),
				)
			);
		}

		// Query string: whitelisted keys, scalar values only.
		$query = array();

		if ( isset( $_POST['query'] ) && is_array( $_POST['query'] ) ) {
			$raw_query = map_deep( wp_unslash( $_POST['query'] ), 'sanitize_text_field' );

			foreach ( self::allowed_query_keys() as $key ) {
				if ( isset( $raw_query[ $key ] ) && is_scalar( $raw_query[ $key ] ) && '' !== (string) $raw_query[ $key ] ) {
					$query[ $key ] = substr( (string) $raw_query[ $key ], 0, 200 );
				}
			}
		}

		$url = Byvano_Settings::public_api_base() . '/' . $path;

		if ( $query ) {
			$url .= '?' . http_build_query( $query, '', '&', PHP_QUERY_RFC3986 );
		}

		$args = array(
			'method'      => $method,
			'timeout'     => self::timeout_for( $method, $path ),
			// The request carries the API key: never follow it to another address.
			'redirection' => 0,
			'headers'     => self::auth_headers( $api_key ),
		);

		if ( 'GET' !== $method && 'DELETE' !== $method ) {
			$body = array();

			if ( isset( $_POST['body'] ) && '' !== $_POST['body'] ) {
				// phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- A JSON document: it is length-checked, decoded, and re-encoded with wp_json_encode() below; text sanitising would corrupt captions (line breaks, emoji, "<3").
				$raw_body = wp_unslash( $_POST['body'] );

				if ( ! is_string( $raw_body ) || strlen( $raw_body ) > self::MAX_BODY_BYTES ) {
					wp_send_json_error(
						array(
							'status'  => 413,
							'message' => __( 'That request is too large.', 'byvano-for-woocommerce' ),
						)
					);
				}

				$body = json_decode( $raw_body, true );

				if ( ! is_array( $body ) ) {
					wp_send_json_error(
						array(
							'status'  => 400,
							'message' => __( 'The request could not be read. Please try again.', 'byvano-for-woocommerce' ),
						)
					);
				}
			}

			$body = self::clean_body( $body );

			$args['headers']['Content-Type'] = 'application/json';
			$args['body']                    = wp_json_encode( empty( $body ) ? new \stdClass() : $body );
		}

		$response = wp_remote_request( $url, $args );

		if ( is_wp_error( $response ) ) {
			Byvano_Logger::error(
				'Scheduler request failed',
				array(
					'path'   => $path,
					'method' => $method,
					'reason' => $response->get_error_message(),
				)
			);

			wp_send_json_error(
				array(
					'status'  => 0,
					'code'    => 'network',
					'message' => sprintf(
						/* translators: %s: underlying connection error. */
						__( 'Could not reach Byvano: %s', 'byvano-for-woocommerce' ),
						$response->get_error_message()
					),
				)
			);
		}

		$code = (int) wp_remote_retrieve_response_code( $response );
		$data = json_decode( wp_remote_retrieve_body( $response ), true );

		if ( $code >= 400 ) {
			Byvano_Logger::error(
				'Scheduler API error',
				array(
					'path'   => $path,
					'method' => $method,
					'status' => $code,
				)
			);
		}

		self::respond( $code, is_array( $data ) ? $data : null, (int) wp_remote_retrieve_header( $response, 'retry-after' ) );
	}

	/**
	 * Sanitise a decoded request body.
	 *
	 * Keys are limited to letters, digits and underscores; values to scalars
	 * and nested lists. Text keeps its line breaks, emoji and characters such
	 * as "<3" (it is a social caption sent as JSON, never printed as HTML), but
	 * invalid UTF-8, null bytes and control characters are removed.
	 *
	 * @param array $data  Decoded JSON.
	 * @param int   $depth Current nesting level.
	 * @return array
	 */
	private static function clean_body( $data, $depth = 0 ) {
		$clean = array();

		foreach ( $data as $key => $value ) {
			$key = is_int( $key ) ? $key : preg_replace( '/[^A-Za-z0-9_]/', '', (string) $key );

			if ( '' === $key ) {
				continue;
			}

			if ( is_array( $value ) ) {
				if ( $depth < 6 ) {
					$clean[ $key ] = self::clean_body( $value, $depth + 1 );
				}
			} elseif ( is_string( $value ) ) {
				$value         = wp_check_invalid_utf8( $value, true );
				$clean[ $key ] = (string) preg_replace( '/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/', '', $value );
			} elseif ( is_bool( $value ) || is_int( $value ) || is_float( $value ) || null === $value ) {
				$clean[ $key ] = $value;
			}
		}

		return $clean;
	}

	/**
	 * File types the Byvano media library accepts (extension regex => MIME).
	 *
	 * @return array
	 */
	private static function media_mimes() {
		return array(
			'jpg|jpeg' => 'image/jpeg',
			'png'      => 'image/png',
			'webp'     => 'image/webp',
			'gif'      => 'image/gif',
			'avif'     => 'image/avif',
			'mp4|m4v'  => 'video/mp4', // The same pair WordPress core registers.
			'webm'     => 'video/webm',
			'mov'      => 'video/quicktime',
		);
	}

	/**
	 * Largest media file this site can forward, in bytes.
	 *
	 * @return int
	 */
	public static function max_media_bytes() {
		return Byvano_API::max_upload_bytes( self::MEDIA_CEILING );
	}

	/**
	 * AJAX: upload one file to the Byvano media library.
	 */
	public static function ajax_api_upload() {
		check_ajax_referer( 'byvano_admin', 'nonce' );
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_send_json_error(
				array(
					'status'  => 403,
					'message' => __( 'Insufficient permissions.', 'byvano-for-woocommerce' ),
				)
			);
		}

		$api_key = Byvano_Settings::api_key();

		if ( '' === $api_key ) {
			wp_send_json_error(
				array(
					'status'  => 401,
					'code'    => 'unauthorized',
					'message' => __( 'No API key is saved for this site yet.', 'byvano-for-woocommerce' ),
				)
			);
		}

		if ( empty( $_FILES['file'] ) || ! is_array( $_FILES['file'] ) ) {
			wp_send_json_error(
				array(
					'status'  => 400,
					'message' => __( 'No file provided.', 'byvano-for-woocommerce' ),
				)
			);
		}

		$error    = isset( $_FILES['file']['error'] ) ? (int) $_FILES['file']['error'] : UPLOAD_ERR_NO_FILE;
		$size     = isset( $_FILES['file']['size'] ) ? (int) $_FILES['file']['size'] : 0;
		$name     = isset( $_FILES['file']['name'] ) && is_string( $_FILES['file']['name'] ) ? sanitize_file_name( wp_unslash( $_FILES['file']['name'] ) ) : '';
		// phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized, WordPress.Security.ValidatedSanitizedInput.MissingUnslash -- A server-generated temporary path; it is verified with is_uploaded_file() below and never output.
		$tmp_name = isset( $_FILES['file']['tmp_name'] ) && is_string( $_FILES['file']['tmp_name'] ) ? $_FILES['file']['tmp_name'] : '';
		$max      = self::max_media_bytes();

		if ( UPLOAD_ERR_INI_SIZE === $error || UPLOAD_ERR_FORM_SIZE === $error || $size > $max ) {
			wp_send_json_error(
				array(
					'status'  => 413,
					'message' => sprintf(
						/* translators: %s: maximum upload size, e.g. "64 MB". */
						__( 'File too large. This site accepts files up to %s.', 'byvano-for-woocommerce' ),
						size_format( $max )
					),
				)
			);
		}

		if ( UPLOAD_ERR_OK !== $error || '' === $tmp_name || '' === $name || $size <= 0 || ! is_uploaded_file( $tmp_name ) ) {
			wp_send_json_error(
				array(
					'status'  => 400,
					'message' => __( 'Upload failed. Please try again.', 'byvano-for-woocommerce' ),
				)
			);
		}

		$check = wp_check_filetype_and_ext( $tmp_name, $name, self::media_mimes() );

		if ( empty( $check['ext'] ) || empty( $check['type'] ) ) {
			wp_send_json_error(
				array(
					'status'  => 415,
					'message' => __( 'Unsupported file type. Use JPG, PNG, WebP, GIF, AVIF, MP4, WebM, MOV or M4V.', 'byvano-for-woocommerce' ),
				)
			);
		}

		if ( 0 === strpos( $check['type'], 'image/' ) && $size > self::IMAGE_CEILING ) {
			wp_send_json_error(
				array(
					'status'  => 413,
					'message' => sprintf(
						/* translators: %s: maximum image size, e.g. "100 MB". */
						__( 'Images can be up to %s.', 'byvano-for-woocommerce' ),
						size_format( self::IMAGE_CEILING )
					),
				)
			);
		}

		if ( ! empty( $check['proper_filename'] ) ) {
			$name = sanitize_file_name( $check['proper_filename'] );
		}

		$fields = array();

		if ( isset( $_POST['folderId'] ) ) {
			$folder_id = sanitize_text_field( wp_unslash( $_POST['folderId'] ) );

			if ( preg_match( '/^[A-Za-z0-9_-]{1,64}$/', $folder_id ) ) {
				$fields['folderId'] = $folder_id;
			}
		}

		$headers = self::auth_headers( $api_key );
		unset( $headers['Accept'], $headers['User-Agent'] );

		$result = Byvano_API::post_file(
			Byvano_Settings::public_api_base() . '/media/upload',
			$tmp_name,
			'file',
			$name,
			$check['type'],
			$fields,
			$headers,
			300
		);

		if ( is_wp_error( $result ) ) {
			Byvano_Logger::error( 'Media upload failed', array( 'reason' => $result->get_error_message() ) );

			wp_send_json_error(
				array(
					'status'  => 0,
					'code'    => 'network',
					'message' => sprintf(
						/* translators: %s: error message returned by the HTTP request. */
						__( 'Upload failed: %s', 'byvano-for-woocommerce' ),
						$result->get_error_message()
					),
				)
			);
		}

		$data = isset( $result['data'] ) && is_array( $result['data'] ) ? $result['data'] : null;

		// The media route reports per-file problems in `rejected`.
		if ( $result['code'] >= 400 && is_array( $data ) && ! empty( $data['rejected'][0]['error'] ) && is_string( $data['rejected'][0]['error'] ) ) {
			$data['error'] = $data['rejected'][0]['error'];
		}

		self::respond( (int) $result['code'], $data );
	}

	/**
	 * AJAX: send a CSV (or a ZIP of media with one CSV) to the bulk importer.
	 *
	 * Byvano validates every row and returns a preview; nothing is scheduled
	 * until the preview is confirmed through PUT media/import.
	 */
	public static function ajax_api_import() {
		check_ajax_referer( 'byvano_admin', 'nonce' );
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_send_json_error(
				array(
					'status'  => 403,
					'message' => __( 'Insufficient permissions.', 'byvano-for-woocommerce' ),
				)
			);
		}

		$api_key = Byvano_Settings::api_key();

		if ( '' === $api_key ) {
			wp_send_json_error(
				array(
					'status'  => 401,
					'code'    => 'unauthorized',
					'message' => __( 'No API key is saved for this site yet.', 'byvano-for-woocommerce' ),
				)
			);
		}

		$error = isset( $_FILES['file']['error'] ) && is_int( $_FILES['file']['error'] ) ? (int) $_FILES['file']['error'] : UPLOAD_ERR_NO_FILE;
		$size  = isset( $_FILES['file']['size'] ) ? (int) $_FILES['file']['size'] : 0;
		$name  = isset( $_FILES['file']['name'] ) && is_string( $_FILES['file']['name'] ) ? sanitize_file_name( wp_unslash( $_FILES['file']['name'] ) ) : '';
		// phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized, WordPress.Security.ValidatedSanitizedInput.MissingUnslash -- A server-generated temporary path, verified with is_uploaded_file() below.
		$tmp   = isset( $_FILES['file']['tmp_name'] ) && is_string( $_FILES['file']['tmp_name'] ) ? $_FILES['file']['tmp_name'] : '';
		$ext   = strtolower( pathinfo( $name, PATHINFO_EXTENSION ) );
		$max   = 'csv' === $ext ? min( self::CSV_CEILING, self::max_media_bytes() ) : self::max_media_bytes();

		if ( UPLOAD_ERR_INI_SIZE === $error || UPLOAD_ERR_FORM_SIZE === $error || $size > $max ) {
			wp_send_json_error(
				array(
					'status'  => 413,
					'message' => sprintf(
						/* translators: %s: maximum upload size, e.g. "64 MB". */
						__( 'File too large. This site accepts files up to %s.', 'byvano-for-woocommerce' ),
						size_format( $max )
					),
				)
			);
		}

		if ( UPLOAD_ERR_OK !== $error || '' === $tmp || $size <= 0 || ! is_uploaded_file( $tmp ) ) {
			wp_send_json_error(
				array(
					'status'  => 400,
					'message' => __( 'Upload failed. Please try again.', 'byvano-for-woocommerce' ),
				)
			);
		}

		if ( ! in_array( $ext, array( 'csv', 'zip' ), true ) || ! self::import_file_looks_like( $tmp, $ext ) ) {
			wp_send_json_error(
				array(
					'status'  => 415,
					'message' => __( 'Choose a CSV file, or a ZIP file that contains your media and one CSV.', 'byvano-for-woocommerce' ),
				)
			);
		}

		$headers = self::auth_headers( $api_key );
		unset( $headers['Accept'], $headers['User-Agent'] );

		$result = Byvano_API::post_file(
			Byvano_Settings::public_api_base() . '/media/import',
			$tmp,
			'file',
			$name,
			'csv' === $ext ? 'text/csv' : 'application/zip',
			array(),
			$headers,
			300
		);

		if ( is_wp_error( $result ) ) {
			Byvano_Logger::error( 'Bulk import upload failed', array( 'reason' => $result->get_error_message() ) );

			wp_send_json_error(
				array(
					'status'  => 0,
					'code'    => 'network',
					'message' => sprintf(
						/* translators: %s: error message returned by the HTTP request. */
						__( 'Upload failed: %s', 'byvano-for-woocommerce' ),
						$result->get_error_message()
					),
				)
			);
		}

		self::respond( (int) $result['code'], isset( $result['data'] ) && is_array( $result['data'] ) ? $result['data'] : null );
	}

	/**
	 * Whether an uploaded file's first bytes match its CSV / ZIP extension.
	 *
	 * @param string $path Temporary file path.
	 * @param string $ext  'csv' or 'zip'.
	 * @return bool
	 */
	private static function import_file_looks_like( $path, $ext ) {
		// phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents -- Reads 512 bytes of a local upload.
		$head = file_get_contents( $path, false, null, 0, 512 );

		if ( false === $head || '' === $head ) {
			return false;
		}

		if ( 'zip' === $ext ) {
			return 0 === strpos( $head, "PK\x03\x04" );
		}

		return false === strpos( $head, "\0" ) && false === stripos( $head, '<?php' ) && 0 !== strpos( $head, 'PK' );
	}

	/**
	 * AJAX: download a ready-to-edit CSV template.
	 */
	public static function ajax_import_template() {
		check_ajax_referer( 'byvano_admin', 'nonce' );
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_die( esc_html__( 'Insufficient permissions.', 'byvano-for-woocommerce' ), '', array( 'response' => 403 ) );
		}

		nocache_headers();
		header( 'Content-Type: text/csv; charset=utf-8' );
		header( 'Content-Disposition: attachment; filename="byvano-schedule-template.csv"' );
		echo "Media,Caption,Hashtags,CTA,Platform,Schedule Time,Account\r\n";
		echo esc_html( 'summer-sale.jpg,Our summer line just dropped,newin summer,Shop now|https://example.com/summer,FACEBOOK,' . gmdate( 'Y-m-d', time() + 7 * DAY_IN_SECONDS ) . ' 14:30,' ) . "\r\n";
		exit;
	}

	/**
	 * Enqueue the scheduler assets. Call on the plugin page only.
	 */
	public static function enqueue() {
		wp_enqueue_style( 'byvano-scheduler', BYVANO_PLUGIN_URL . 'assets/scheduler.css', array( 'byvano-admin' ), byvano_asset_version( 'assets/scheduler.css' ) );
		wp_enqueue_script( 'byvano-scheduler', BYVANO_PLUGIN_URL . 'assets/scheduler.js', array( 'jquery', 'byvano-admin' ), byvano_asset_version( 'assets/scheduler.js' ), true );

		$max = self::max_media_bytes();

		wp_localize_script(
			'byvano-scheduler',
			'byvanoScheduler',
			array(
				'siteUrl'        => Byvano_Settings::site_url(),
				'dashboardUrl'   => Byvano_Settings::site_url() . '/dashboard/settings',
				'maxUploadBytes' => $max,
				'maxUploadLabel' => size_format( $max ),
				'accept'         => '.jpg,.jpeg,.png,.webp,.gif,.avif,.mp4,.webm,.mov,.m4v',
				'imageMaxBytes'  => min( $max, self::IMAGE_CEILING ),
				'imageMaxLabel'  => size_format( min( $max, self::IMAGE_CEILING ) ),
				'templateUrl'    => add_query_arg(
					array(
						'action' => 'byvano_import_template',
						'nonce'  => wp_create_nonce( 'byvano_admin' ),
					),
					admin_url( 'admin-ajax.php' )
				),
				'connectionsUrl' => Byvano_Settings::site_url() . '/dashboard/connections',
				'editorUrl'      => Byvano_Settings::site_url() . '/dashboard/editor',
				'pricingUrl'     => Byvano_Settings::site_url() . '/pricing',
				'timezones'      => timezone_identifiers_list(),
				'locale'         => str_replace( '_', '-', get_user_locale() ),
				'startOfWeek'    => (int) get_option( 'start_of_week', 0 ),
				'i18n'           => self::script_strings(),
			)
		);
	}

	/**
	 * Translatable strings used by scheduler.js.
	 *
	 * @return array
	 */
	private static function script_strings() {
		return array(
			// Shared.
			'loading'            => __( 'Loading…', 'byvano-for-woocommerce' ),
			'genericError'       => __( 'Something went wrong. Please try again.', 'byvano-for-woocommerce' ),
			'networkError'       => __( 'Network error. Please try again.', 'byvano-for-woocommerce' ),
			'retry'              => __( 'Retry', 'byvano-for-woocommerce' ),
			'save'               => __( 'Save', 'byvano-for-woocommerce' ),
			'saving'             => __( 'Saving…', 'byvano-for-woocommerce' ),
			'cancel'             => __( 'Cancel', 'byvano-for-woocommerce' ),
			'close'              => __( 'Close', 'byvano-for-woocommerce' ),
			'delete'             => __( 'Delete', 'byvano-for-woocommerce' ),
			'edit'               => __( 'Edit', 'byvano-for-woocommerce' ),
			'remove'             => __( 'Remove', 'byvano-for-woocommerce' ),
			'previous'           => __( 'Previous', 'byvano-for-woocommerce' ),
			'next'               => __( 'Next', 'byvano-for-woocommerce' ),
			'today'              => __( 'Today', 'byvano-for-woocommerce' ),
			'all'                => __( 'All', 'byvano-for-woocommerce' ),
			'none'               => __( '— None —', 'byvano-for-woocommerce' ),
			'view'               => __( 'View', 'byvano-for-woocommerce' ),
			'dash'               => __( '—', 'byvano-for-woocommerce' ),
			/* translators: 1: current page number, 2: total number of pages. */
			'pageOf'             => __( 'Page %1$s of %2$s', 'byvano-for-woocommerce' ),

			// Reconnect (missing API scopes).
			'reconnectTitle'     => __( 'Reconnect your Byvano account to enable the scheduler', 'byvano-for-woocommerce' ),
			'reconnectBody'      => __( 'The API key saved on this site was created before the scheduler existed and is not allowed to use it. Create a new API key in your Byvano dashboard, then paste it under Settings → API connection.', 'byvano-for-woocommerce' ),
			'reconnectButton'    => __( 'Reconnect', 'byvano-for-woocommerce' ),
			'openDashboard'      => __( 'Open Byvano dashboard', 'byvano-for-woocommerce' ),


			// Post statuses.
			'statusDraft'        => __( 'Draft', 'byvano-for-woocommerce' ),
			'statusQueued'       => __( 'Queued', 'byvano-for-woocommerce' ),
			'statusScheduled'    => __( 'Scheduled', 'byvano-for-woocommerce' ),
			'statusPublishing'   => __( 'Publishing', 'byvano-for-woocommerce' ),
			'statusPublished'    => __( 'Published', 'byvano-for-woocommerce' ),
			'statusFailed'       => __( 'Failed', 'byvano-for-woocommerce' ),
			'statusCanceled'     => __( 'Canceled', 'byvano-for-woocommerce' ),

			// Posts.
			'noPostsBody'        => __( 'Write your first post and schedule it to your connected accounts.', 'byvano-for-woocommerce' ),
			'newPost'            => __( 'New post', 'byvano-for-woocommerce' ),
			'noCaption'          => __( '(no caption)', 'byvano-for-woocommerce' ),
			'notScheduled'       => __( 'Not scheduled', 'byvano-for-woocommerce' ),
			'publishNow'         => __( 'Publish now', 'byvano-for-woocommerce' ),
			'reschedule'         => __( 'Reschedule', 'byvano-for-woocommerce' ),
			'editPost'           => __( 'Edit post', 'byvano-for-woocommerce' ),
			'confirmDeletePost'  => __( 'Delete this post? This cannot be undone. Posts that are already live on a social network are not removed from that network.', 'byvano-for-woocommerce' ),
			'confirmPublishNow'  => __( 'Publish this post to its accounts right now?', 'byvano-for-woocommerce' ),
			'postDeleted'        => __( 'Post deleted.', 'byvano-for-woocommerce' ),
			'postUpdated'        => __( 'Post updated.', 'byvano-for-woocommerce' ),
			'postPublishing'     => __( 'Publishing now. This can take a minute.', 'byvano-for-woocommerce' ),
			'postRescheduled'    => __( 'Post rescheduled.', 'byvano-for-woocommerce' ),
			'caption'            => __( 'Caption', 'byvano-for-woocommerce' ),
			'date'               => __( 'Date', 'byvano-for-woocommerce' ),
			'time'               => __( 'Time', 'byvano-for-woocommerce' ),
			'pickDateTime'       => __( 'Choose a date and time.', 'byvano-for-woocommerce' ),
			'timeInPast'         => __( 'That time is in the past.', 'byvano-for-woocommerce' ),
			/* translators: %s: timezone name, e.g. "America/Chicago". */
			'timesIn'            => __( 'Times are shown in %s.', 'byvano-for-woocommerce' ),

			// Calendar.
			'addPost'            => __( 'Add post', 'byvano-for-woocommerce' ),
			/* translators: %s: number of additional posts on a calendar day. */
			'morePosts'          => __( '+%s more', 'byvano-for-woocommerce' ),

			// Compose.
			'composeTitle'       => __( 'Create a post', 'byvano-for-woocommerce' ),
			'accounts'           => __( 'Accounts', 'byvano-for-woocommerce' ),
			'noAccounts'         => __( 'No publishing accounts are connected yet.', 'byvano-for-woocommerce' ),
			'connectAccounts'    => __( 'Connect accounts', 'byvano-for-woocommerce' ),
			'manageAccounts'     => __( 'Manage accounts', 'byvano-for-woocommerce' ),
			'captionPlaceholder' => __( 'What do you want to share?', 'byvano-for-woocommerce' ),
			'media'              => __( 'Media', 'byvano-for-woocommerce' ),
			'fromLibrary'        => __( 'Choose from media library', 'byvano-for-woocommerce' ),
			'uploadFile'         => __( 'Upload a file', 'byvano-for-woocommerce' ),
			'useByvanoVideo'     => __( 'Use a Byvano video', 'byvano-for-woocommerce' ),
			'byvanoVideoNote'    => __( 'Videos you uploaded to Byvano. Imported YouTube, Instagram and TikTok videos cannot be re-published from here.', 'byvano-for-woocommerce' ),
			'noByvanoVideos'     => __( 'No uploaded Byvano videos found.', 'byvano-for-woocommerce' ),
			'noMediaAttached'    => __( 'No media attached.', 'byvano-for-woocommerce' ),
			'postType'           => __( 'Post type', 'byvano-for-woocommerce' ),
			'typeText'           => __( 'Text', 'byvano-for-woocommerce' ),
			'typePhoto'          => __( 'Photo', 'byvano-for-woocommerce' ),
			'typeVideo'          => __( 'Video', 'byvano-for-woocommerce' ),
			'typeReel'           => __( 'Reel / Short', 'byvano-for-woocommerce' ),
			'typeStory'          => __( 'Story', 'byvano-for-woocommerce' ),
			'when'               => __( 'When', 'byvano-for-woocommerce' ),
			'whenSchedule'       => __( 'Schedule', 'byvano-for-woocommerce' ),
			'whenNow'            => __( 'Publish now', 'byvano-for-woocommerce' ),
			'whenDraft'          => __( 'Save as draft', 'byvano-for-woocommerce' ),
			'submitSchedule'     => __( 'Schedule post', 'byvano-for-woocommerce' ),
			'submitNow'          => __( 'Publish now', 'byvano-for-woocommerce' ),
			'submitDraft'        => __( 'Save draft', 'byvano-for-woocommerce' ),
			'selectAccount'      => __( 'Select at least one account.', 'byvano-for-woocommerce' ),
			'needContent'        => __( 'Add a caption or attach media.', 'byvano-for-woocommerce' ),
			'postCreated'        => __( 'Post saved.', 'byvano-for-woocommerce' ),
			/* translators: 1: platform name, 2: number of characters over the limit. */
			'overLimit'          => __( '%1$s: %2$s characters over the limit', 'byvano-for-woocommerce' ),
			'ytOptions'          => __( 'YouTube options', 'byvano-for-woocommerce' ),
			'ytTitle'            => __( 'Video title', 'byvano-for-woocommerce' ),
			'ytPrivacy'          => __( 'Visibility', 'byvano-for-woocommerce' ),
			'ytPublic'           => __( 'Public', 'byvano-for-woocommerce' ),
			'ytUnlisted'         => __( 'Unlisted', 'byvano-for-woocommerce' ),
			'ytPrivate'          => __( 'Private', 'byvano-for-woocommerce' ),
			'ytKids'             => __( 'Is this video made for kids?', 'byvano-for-woocommerce' ),
			'ytKidsYes'          => __( 'Yes, made for kids', 'byvano-for-woocommerce' ),
			'ytKidsNo'           => __( 'No, not made for kids', 'byvano-for-woocommerce' ),
			'ytKidsChoose'       => __( 'Choose…', 'byvano-for-woocommerce' ),
			'ytKidsNeeded'       => __( 'Tell YouTube whether the video is made for kids.', 'byvano-for-woocommerce' ),

			// AI helper.
			'aiTitle'            => __( 'AI caption helper', 'byvano-for-woocommerce' ),
			'aiBrief'            => __( 'Describe the post in a sentence', 'byvano-for-woocommerce' ),
			'aiTone'             => __( 'Tone (optional)', 'byvano-for-woocommerce' ),
			'aiGenerate'         => __( 'Generate caption', 'byvano-for-woocommerce' ),
			'aiGenerating'       => __( 'Generating…', 'byvano-for-woocommerce' ),
			'aiUse'              => __( 'Use this caption', 'byvano-for-woocommerce' ),
			'aiNeedBrief'        => __( 'Add a short description or attach media first.', 'byvano-for-woocommerce' ),
			'aiDisclosure'       => __( 'Your description and the attached media link are sent to Byvano to draft a caption.', 'byvano-for-woocommerce' ),

			// Added in 2.6.0.
			'sessionExpired'     => __( 'Your WordPress session has expired. Reload this page and try again.', 'byvano-for-woocommerce' ),
			'confirm'            => __( 'Confirm', 'byvano-for-woocommerce' ),
			'maybeSaved'         => __( 'Byvano did not answer in time. Your post may have been saved, so check Posts before trying again. Trying again from here will not create a second copy.', 'byvano-for-woocommerce' ),
			'uploadRunning'      => __( 'Wait for the upload to finish, then try again.', 'byvano-for-woocommerce' ),
			/* translators: 1: network name, 2: post type, e.g. "Story". */
			'typeUnsupported'    => __( '%1$s cannot publish this post type (%2$s). Remove that account or change the post type.', 'byvano-for-woocommerce' ),
			/* translators: %s: network name. */
			'mediaNeeded'        => __( '%s needs an image or a video.', 'byvano-for-woocommerce' ),
			/* translators: %s: maximum image size, e.g. "100 MB". */
			'imageTooLarge'      => __( 'Images can be up to %s.', 'byvano-for-woocommerce' ),
			'replaceCaption'     => __( 'Replace the caption you wrote with this one?', 'byvano-for-woocommerce' ),
			'discardPost'        => __( 'Clear this post and start again?', 'byvano-for-woocommerce' ),
			'clearPost'          => __( 'Clear', 'byvano-for-woocommerce' ),
			'signOffNote'        => __( 'Byvano adds this line to your posts:', 'byvano-for-woocommerce' ),
			'signOffRemove'      => __( 'See how to remove it', 'byvano-for-woocommerce' ),
			/* translators: 1: posts used, 2: monthly limit. */
			'usagePosts'         => __( '%1$s of %2$s posts used this month', 'byvano-for-woocommerce' ),
			/* translators: 1: accounts connected, 2: limit. */
			'usageAccounts'      => __( '%1$s of %2$s accounts connected', 'byvano-for-woocommerce' ),
			'usageUnlimited'     => __( 'Unlimited posts and accounts', 'byvano-for-woocommerce' ),
			'openEditor'         => __( 'Open the video editor', 'byvano-for-woocommerce' ),
			'searchMedia'        => __( 'Search files', 'byvano-for-woocommerce' ),
			'dayPosts'           => __( 'Posts on this day', 'byvano-for-woocommerce' ),
			'cancelPost'         => __( 'Cancel post', 'byvano-for-woocommerce' ),
			'confirmCancelPost'  => __( 'Cancel this post? It stays in your list as canceled and will not be published.', 'byvano-for-woocommerce' ),
			'postCanceled'       => __( 'Post canceled.', 'byvano-for-woocommerce' ),
			'someFailed'         => __( 'Saved, but at least one account reported a problem. See the post for details.', 'byvano-for-woocommerce' ),
			'altText'            => __( 'Alt text (describes the image)', 'byvano-for-woocommerce' ),
			'firstComment'       => __( 'First comment', 'byvano-for-woocommerce' ),
			'moreOptions'        => __( 'More options', 'byvano-for-woocommerce' ),
			'perNetwork'         => __( 'Different caption for one network', 'byvano-for-woocommerce' ),
			'useMainCaption'     => __( 'Uses the main caption', 'byvano-for-woocommerce' ),
			'ctaLabel'           => __( 'Call to action', 'byvano-for-woocommerce' ),
			'ctaUrl'             => __( 'Link', 'byvano-for-woocommerce' ),
			'ctaHelp'            => __( 'Added to the end of the caption.', 'byvano-for-woocommerce' ),
			'ctaInvalid'         => __( 'The link must start with https://', 'byvano-for-woocommerce' ),
			'hashtags'           => __( 'Hashtags', 'byvano-for-woocommerce' ),
			'hashtagsHelp'       => __( 'Separate with spaces or commas. Up to 30.', 'byvano-for-woocommerce' ),
			'ttOptions'          => __( 'TikTok options', 'byvano-for-woocommerce' ),
			'ttPrivacy'          => __( 'Who can see this post', 'byvano-for-woocommerce' ),
			'ttChoose'           => __( 'Choose…', 'byvano-for-woocommerce' ),
			'ttPublic'           => __( 'Everyone', 'byvano-for-woocommerce' ),
			'ttFriends'          => __( 'Friends', 'byvano-for-woocommerce' ),
			'ttFollowers'        => __( 'Followers', 'byvano-for-woocommerce' ),
			'ttSelf'             => __( 'Only me', 'byvano-for-woocommerce' ),
			'ttComment'          => __( 'Allow comments', 'byvano-for-woocommerce' ),
			'ttDuet'             => __( 'Allow duets', 'byvano-for-woocommerce' ),
			'ttStitch'           => __( 'Allow stitches', 'byvano-for-woocommerce' ),
			'ttCommercial'       => __( 'This post promotes a brand, product or service', 'byvano-for-woocommerce' ),
			'ttBrandOrganic'     => __( 'Your brand', 'byvano-for-woocommerce' ),
			'ttBranded'          => __( 'Branded content (paid partnership)', 'byvano-for-woocommerce' ),
			'ttConsent'          => __( 'By posting, you agree to TikTok’s Music Usage Confirmation.', 'byvano-for-woocommerce' ),
			'ttConsentNeeded'    => __( 'Agree to the TikTok confirmation first.', 'byvano-for-woocommerce' ),
			'ttPrivacyNeeded'    => __( 'Choose who can see the TikTok post.', 'byvano-for-woocommerce' ),
			'ttBrandNeeded'      => __( 'Choose your brand, branded content, or both for TikTok.', 'byvano-for-woocommerce' ),
			'ttBrandedPrivate'   => __( 'TikTok branded content cannot be visible only to you.', 'byvano-for-woocommerce' ),
			'titleImport'        => __( 'Bulk import', 'byvano-for-woocommerce' ),
			'descImport'         => __( 'Schedule many posts at once from a spreadsheet.', 'byvano-for-woocommerce' ),
			'impHow'             => __( 'Fill in the template in Excel or Google Sheets, one row per post, and upload it as CSV. To include the media, upload a ZIP with the files and the CSV together.', 'byvano-for-woocommerce' ),
			'impPlatforms'       => __( 'Bulk import schedules Facebook, Instagram and LinkedIn posts. Use New post for other networks.', 'byvano-for-woocommerce' ),
			'impTemplate'        => __( 'Download the template', 'byvano-for-woocommerce' ),
			'impChoose'          => __( 'Choose a CSV or ZIP file', 'byvano-for-woocommerce' ),
			'impChecking'        => __( 'Checking your file…', 'byvano-for-woocommerce' ),
			/* translators: 1: rows ready, 2: rows with errors. */
			'impSummary'         => __( '%1$s ready, %2$s need a fix', 'byvano-for-woocommerce' ),
			/* translators: %s: number of posts. */
			'impApply'           => __( 'Create posts (%s)', 'byvano-for-woocommerce' ),
			'impApplying'        => __( 'Creating posts…', 'byvano-for-woocommerce' ),
			/* translators: 1: posts created, 2: rows that failed. */
			'impDone'            => __( 'Posts created: %1$s. Rows that failed: %2$s.', 'byvano-for-woocommerce' ),
			/* translators: %s: number of posts. */
			'impMoved'           => __( 'Moved to the next free day because of the daily limit: %s', 'byvano-for-woocommerce' ),
			/* translators: %s: number of files. */
			'impZipOnly'         => __( 'Files added to your media library: %s. No CSV was found in the ZIP, so no post was created.', 'byvano-for-woocommerce' ),
			'impRow'             => __( 'Row', 'byvano-for-woocommerce' ),
			'impStatus'          => __( 'Status', 'byvano-for-woocommerce' ),
			'impReady'           => __( 'Ready', 'byvano-for-woocommerce' ),
			'impFix'             => __( 'Needs a fix', 'byvano-for-woocommerce' ),
			'impAgain'           => __( 'Import another file', 'byvano-for-woocommerce' ),
			'impHistory'         => __( 'Recent imports', 'byvano-for-woocommerce' ),
			'impUncertain'       => __( 'The import is still running or the connection was lost. Open Posts in a minute to see what was created before you upload the file again.', 'byvano-for-woocommerce' ),
			'viewPosts'          => __( 'View posts', 'byvano-for-woocommerce' ),
			'topHashtags'        => __( 'Hashtag performance', 'byvano-for-woocommerce' ),
			'hashtag'            => __( 'Hashtag', 'byvano-for-woocommerce' ),
			'avgReach'           => __( 'Average reach', 'byvano-for-woocommerce' ),
			'noHashtags'         => __( 'No hashtag data in this period.', 'byvano-for-woocommerce' ),

			// Media library.
			'mediaLibrary'       => __( 'Media library', 'byvano-for-woocommerce' ),
			'noMediaBody'        => __( 'Upload images or videos to reuse them in your posts.', 'byvano-for-woocommerce' ),
			'upload'             => __( 'Upload', 'byvano-for-woocommerce' ),
			'uploading'          => __( 'Uploading…', 'byvano-for-woocommerce' ),
			'uploadComplete'     => __( 'Upload complete.', 'byvano-for-woocommerce' ),
			'uploadFailed'       => __( 'Upload failed. Please try again.', 'byvano-for-woocommerce' ),
			/* translators: %s: maximum upload size, e.g. "64 MB". */
			'fileTooLarge'       => __( 'File too large. This site accepts files up to %s.', 'byvano-for-woocommerce' ),
			'confirmDeleteMedia' => __( 'Delete this file from your Byvano media library? Scheduled posts that already use it keep their copy.', 'byvano-for-woocommerce' ),
			'mediaDeleted'       => __( 'File deleted.', 'byvano-for-woocommerce' ),
			'allFolders'         => __( 'All files', 'byvano-for-woocommerce' ),
			'unfiled'            => __( 'Unfiled', 'byvano-for-woocommerce' ),
			'newFolder'          => __( 'New folder', 'byvano-for-woocommerce' ),
			'folderName'         => __( 'Folder name', 'byvano-for-woocommerce' ),
			'createFolder'       => __( 'Create folder', 'byvano-for-woocommerce' ),
			'images'             => __( 'Images', 'byvano-for-woocommerce' ),
			'videos'             => __( 'Videos', 'byvano-for-woocommerce' ),
			'loadMore'           => __( 'Load more', 'byvano-for-woocommerce' ),
			'select'             => __( 'Select', 'byvano-for-woocommerce' ),

			// Analytics.
			'last7'              => __( '7 days', 'byvano-for-woocommerce' ),
			'last30'             => __( '30 days', 'byvano-for-woocommerce' ),
			'last90'             => __( '90 days', 'byvano-for-woocommerce' ),
			'totalPosts'         => __( 'Posts', 'byvano-for-woocommerce' ),
			'published'          => __( 'Published', 'byvano-for-woocommerce' ),
			'failed'             => __( 'Failed', 'byvano-for-woocommerce' ),
			'successRate'        => __( 'Success rate', 'byvano-for-woocommerce' ),
			'followers'          => __( 'Followers', 'byvano-for-woocommerce' ),
			'reach'              => __( 'Reach', 'byvano-for-woocommerce' ),
			'views'              => __( 'Views', 'byvano-for-woocommerce' ),
			'videoViews'         => __( 'Video views', 'byvano-for-woocommerce' ),
			'engagements'        => __( 'Engagements', 'byvano-for-woocommerce' ),
			'engagementRate'     => __( 'Engagement rate', 'byvano-for-woocommerce' ),
			'likes'              => __( 'Likes', 'byvano-for-woocommerce' ),
			'comments'           => __( 'Comments', 'byvano-for-woocommerce' ),
			'shares'             => __( 'Shares', 'byvano-for-woocommerce' ),
			'post'               => __( 'Post', 'byvano-for-woocommerce' ),
			'account'            => __( 'Account', 'byvano-for-woocommerce' ),
			'publishedOn'        => __( 'Published', 'byvano-for-woocommerce' ),
			'delivery'           => __( 'Publishing results', 'byvano-for-woocommerce' ),
			'accountPerformance' => __( 'Account performance', 'byvano-for-woocommerce' ),
			'postPerformance'    => __( 'Post performance', 'byvano-for-woocommerce' ),
			'noPublishedPosts'   => __( 'No published posts in this period.', 'byvano-for-woocommerce' ),
			'vsPrevious'         => __( 'vs previous period', 'byvano-for-woocommerce' ),

			// Default accounts (the accounts themselves are managed on the Connect tab).
			'defaultUpdated'     => __( 'Default account updated.', 'byvano-for-woocommerce' ),

			// Workspace settings.
			'workspace'          => __( 'Workspace', 'byvano-for-woocommerce' ),
			'timezone'           => __( 'Scheduling timezone', 'byvano-for-woocommerce' ),
			'timezoneHelp'       => __( 'Post times are entered and shown in this timezone. Changing it does not move posts that are already scheduled.', 'byvano-for-woocommerce' ),
			/* translators: %s: current local date and time in the workspace timezone. */
			'localTimeNow'       => __( 'Current time there: %s', 'byvano-for-woocommerce' ),
			'timezoneSaved'      => __( 'Timezone saved.', 'byvano-for-woocommerce' ),
			'defaultAccounts'    => __( 'Default accounts', 'byvano-for-woocommerce' ),
			'defaultAccountsHelp' => __( 'The default account for each network is pre-selected when you write a new post.', 'byvano-for-woocommerce' ),

			// Page titles and breadcrumb labels for each view.
			'titlePosts'         => __( 'Posts', 'byvano-for-woocommerce' ),
			'titleCalendar'      => __( 'Calendar', 'byvano-for-woocommerce' ),
			'titleCompose'       => __( 'New post', 'byvano-for-woocommerce' ),
			'titleMedia'         => __( 'Media library', 'byvano-for-woocommerce' ),
			'titleAnalytics'     => __( 'Social analytics', 'byvano-for-woocommerce' ),
			'titleSettings'      => __( 'Scheduler settings', 'byvano-for-woocommerce' ),
			'descPosts'          => __( 'Plan, schedule and publish posts to your connected social accounts.', 'byvano-for-woocommerce' ),
			'descCalendar'       => __( 'Everything scheduled and published, month by month.', 'byvano-for-woocommerce' ),
			'descCompose'        => __( 'Write once and publish to every account you choose.', 'byvano-for-woocommerce' ),
			'descMedia'          => __( 'Images and videos you can reuse in your posts.', 'byvano-for-woocommerce' ),
			'descAnalytics'      => __( 'Publishing results and how your posts performed.', 'byvano-for-woocommerce' ),
			'descSettings'       => __( 'Scheduling timezone and default accounts.', 'byvano-for-woocommerce' ),

			// Home: needs-attention list.
			/* translators: 1: social network name, 2: account name. */
			'attnReconnect'      => __( '%1$s “%2$s” needs reconnecting', 'byvano-for-woocommerce' ),
			'attnBody'           => __( 'Scheduled posts for this account cannot publish until it is reconnected.', 'byvano-for-woocommerce' ),
			'attnAllGood'        => __( 'All publishing accounts are healthy.', 'byvano-for-woocommerce' ),
			'attnNoAccounts'     => __( 'No publishing account is connected yet.', 'byvano-for-woocommerce' ),
			/* translators: %s: number of scheduled posts. */
			'scheduledCount'     => __( '%s scheduled', 'byvano-for-woocommerce' ),
		);
	}

	/**
	 * Print the Scheduler tab panel.
	 *
	 * The views are rendered by assets/scheduler.js into #byvano-sch-view.
	 */
	public static function render_panel() {
		// Posts, Calendar and Media library are opened from the sidebar; the
		// remaining views sit in this compact switcher.
		$views = array(
			'compose'   => array(
				'icon'  => 'edit',
				'label' => __( 'Compose', 'byvano-for-woocommerce' ),
			),
			'analytics' => array(
				'icon'  => 'chart',
				'label' => __( 'Social analytics', 'byvano-for-woocommerce' ),
			),
			'settings'  => array(
				'icon'  => 'gear',
				'label' => __( 'Scheduler settings', 'byvano-for-woocommerce' ),
			),
		);
		?>
		<div class="byvano-panel" id="panel-scheduler">
			<div class="byvano-panel-header">
				<div>
					<h1 class="byvano-page-heading" id="byvano-sch-title"><?php esc_html_e( 'Posts', 'byvano-for-woocommerce' ); ?></h1>
					<p class="byvano-page-desc" id="byvano-sch-desc"><?php esc_html_e( 'Plan, schedule and publish posts to your connected social accounts.', 'byvano-for-woocommerce' ); ?></p>
				</div>
				<div class="byvano-panel-actions">
					<div class="byvano-seg byvano-sch-nav" id="byvano-sch-nav">
						<?php foreach ( $views as $view => $item ) : ?>
							<button type="button" class="byvano-filter-btn" data-sch-view="<?php echo esc_attr( $view ); ?>" title="<?php echo esc_attr( $item['label'] ); ?>" aria-pressed="false">
								<?php byvano_the_icon( $item['icon'], 14 ); ?>
								<span><?php echo esc_html( $item['label'] ); ?></span>
							</button>
						<?php endforeach; ?>
					</div>
					<?php // Publishing accounts are managed on the Connections page (admin.js handles data-goto). ?>
					<button type="button" class="byvano-btn byvano-btn-outline" data-goto="connect"><?php byvano_the_icon( 'plug', 15 ); ?><?php esc_html_e( 'Manage accounts', 'byvano-for-woocommerce' ); ?></button>
				</div>
			</div>

			<div id="byvano-sch-notice"></div>

			<div id="byvano-sch-view" class="byvano-sch-view">
				<div class="byvano-loading-spinner"><?php esc_html_e( 'Loading…', 'byvano-for-woocommerce' ); ?></div>
			</div>

			<div id="byvano-sch-modal-host"></div>
		</div>
		<?php
	}
}
