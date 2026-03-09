/**
 * 🪐 Orbit-Http
 * 
 * A lightweight, Axios-like HTTP client built specifically for the TitanPL Gravity Runtime.
 * It provides a synchronous-feeling API, automatic JSON serialization/deserialization, 
 * request/response interceptors, query parameter builders, and automatic retries 
 * with exponential backoff using Titan's native `t.time.sleep()`.
 * 
 * @module orbit-http
 */

/**
 * Configuration options for creating an OrbitHttp instance.
 */
export interface OrbitConfig {
    /**
     * The base URL that will be prepended to all request URLs unless the request URL is absolute.
     */
    baseURL?: string;
    /**
     * Default headers to be sent with every request.
     */
    headers?: Record<string, string>;
    /**
     * The number of milliseconds before the request times out. If the request takes longer than
     * `timeout`, it will be aborted. Defaults to `0` (no timeout).
     */
    timeout?: number;
}

/**
 * Configuration options for a specific HTTP request.
 */
export interface OrbitRequestConfig extends OrbitConfig {
    /**
     * The URL path for the request. If a `baseURL` is configured, it will be prepended to this.
     */
    url?: string;
    /**
     * The HTTP method (e.g., 'GET', 'POST', 'PUT', 'DELETE'). Defaults to 'GET'.
     */
    method?: string;
    /**
     * URL query parameters to be serialized and appended to the URL.
     */
    params?: Record<string, string | number | boolean | null | undefined>;
    /**
     * The data to be sent as the request body. If it is an object, it will automatically be
     * serialized to JSON and the `Content-Type: application/json` header will be set.
     */
    data?: any;
    /**
     * The number of times to retry the request if it fails due to a network error or a 5xx server error.
     * Retries use exponential backoff via Titan's `t.time.sleep()`.
     */
    retry?: number;
}

/**
 * The standardized response object returned by all orbit-http requests.
 */
export interface OrbitResponse<T = any> {
    /**
     * The parsed response payload. If the response `Content-Type` is `application/json`,
     * this will be automatically parsed into a JavaScript object. Otherwise, it will be a string.
     */
    data: T;
    /**
     * The HTTP status code returned by the server (e.g., 200, 404, 500).
     */
    status: number;
    /**
     * The response headers returned by the server. All header keys are normalized to lowercase.
     */
    headers: Record<string, string>;
    /**
     * A boolean indicating if the request was successful (status code in the range 200-299).
     */
    ok: boolean;
}

/**
 * Manages interceptors for requests or responses.
 */
export interface InterceptorManager<V> {
    /**
     * Registers an interceptor function.
     * 
     * @param onFulfilled A function that receives the config or response object and returns a modified version.
     * @param onRejected An optional function that handles errors thrown during the interceptor chain.
     * @returns An ID representing the registered interceptor, which can be used to remove it.
     */
    use(
        onFulfilled?: (value: V) => V,
        onRejected?: (error: any) => any
    ): number;

    /**
     * Removes a registered interceptor by its ID.
     * 
     * @param id The ID returned by `use()`.
     */
    eject(id: number): void;
}

/**
 * The core OrbitHttp client class.
 */
export class OrbitHttp {
    /**
     * Creates a new OrbitHttp instance.
     * 
     * @param defaults Default configuration for this instance.
     */
    constructor(defaults?: OrbitConfig);

    /**
     * The default configuration used by this instance.
     */
    defaults: OrbitConfig;

    /**
     * The interceptor managers for this instance.
     */
    interceptors: {
        /**
         * Interceptors that run before a request is dispatched.
         */
        request: InterceptorManager<OrbitRequestConfig>;
        /**
         * Interceptors that run after a response is received but before it is returned.
         */
        response: InterceptorManager<OrbitResponse>;
    };

    /**
     * Dispatches an HTTP request.
     * 
     * @param configOrURL The complete request configuration object, or the URL string.
     * @param extra If `configOrURL` is a string, this provides the rest of the configuration.
     * @returns The standard response object.
     */
    request<T = any>(configOrURL: string | OrbitRequestConfig, extra?: Partial<OrbitRequestConfig>): OrbitResponse<T>;

    /**
     * Dispatches an HTTP GET request.
     * 
     * @param url The URL path.
     * @param config Optional configuration for this request.
     * @returns The standard response object.
     */
    get<T = any>(url: string, config?: OrbitRequestConfig): OrbitResponse<T>;

    /**
     * Dispatches an HTTP DELETE request.
     * 
     * @param url The URL path.
     * @param config Optional configuration for this request.
     * @returns The standard response object.
     */
    delete<T = any>(url: string, config?: OrbitRequestConfig): OrbitResponse<T>;

    /**
     * Dispatches an HTTP POST request.
     * 
     * @param url The URL path.
     * @param data The payload to send in the request body. Automatically serialized if it's an object.
     * @param config Optional configuration for this request.
     * @returns The standard response object.
     */
    post<T = any>(url: string, data?: any, config?: OrbitRequestConfig): OrbitResponse<T>;

    /**
     * Dispatches an HTTP PUT request.
     * 
     * @param url The URL path.
     * @param data The payload to send in the request body. Automatically serialized if it's an object.
     * @param config Optional configuration for this request.
     * @returns The standard response object.
     */
    put<T = any>(url: string, data?: any, config?: OrbitRequestConfig): OrbitResponse<T>;

    /**
     * Dispatches an HTTP PATCH request.
     * 
     * @param url The URL path.
     * @param data The payload to send in the request body. Automatically serialized if it's an object.
     * @param config Optional configuration for this request.
     * @returns The standard response object.
     */
    patch<T = any>(url: string, data?: any, config?: OrbitRequestConfig): OrbitResponse<T>;
}

/**
 * Factory function to natively create a new OrbitHttp instance.
 * 
 * @param defaults The default configuration to apply to the newly created instance.
 * @returns A new OrbitHttp instance.
 */
export function create(defaults?: OrbitConfig): OrbitHttp;

/**
 * The default orbit-http client. Provides factory methods, interceptors, and Axios-like request wrappers.
 */
declare const http: {
    /**
     * Factory function to seamlessly create a new OrbitHttp instance.
     */
    create: typeof create;
    /**
     * Dispatch a generic HTTP request using the default instance.
     */
    request: OrbitHttp['request'];
    /**
     * Dispatch a GET request using the default instance.
     */
    get: OrbitHttp['get'];
    /**
     * Dispatch a POST request using the default instance.
     */
    post: OrbitHttp['post'];
    /**
     * Dispatch a PUT request using the default instance.
     */
    put: OrbitHttp['put'];
    /**
     * Dispatch a PATCH request using the default instance.
     */
    patch: OrbitHttp['patch'];
    /**
     * Dispatch a DELETE request using the default instance.
     */
    delete: OrbitHttp['delete'];
    /**
     * Access the request and response interceptors for the default instance.
     */
    interceptors: OrbitHttp['interceptors'];
};

export default http;
