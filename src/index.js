import { fetch } from "@titanpl/native"
import "@titanpl/node/globals"
import { registerExtension } from "../utils/registerExtension"

// ---------------------------------------------------------------------------
//  Helpers
// ---------------------------------------------------------------------------

function buildURL(base, path, params) {
    let url = base
        ? base.replace(/\/+$/, "") + "/" + (path || "").replace(/^\/+/, "")
        : path || ""

    if (params && typeof params === "object") {
        const entries = Object.entries(params).filter(
            ([, v]) => v !== undefined && v !== null
        )
        if (entries.length) {
            const qs = entries
                .map(([k, v]) => encodeURIComponent(k) + "=" + encodeURIComponent(v))
                .join("&")
            url += (url.includes("?") ? "&" : "?") + qs
        }
    }

    return url
}

function normalizeHeaders(raw) {
    if (!raw) return {}
    const out = {}

    if (typeof raw.forEach === "function") {
        raw.forEach((value, key) => {
            out[key.toLowerCase()] = value
        })
    } else {
        for (const key of Object.keys(raw)) {
            out[key.toLowerCase()] = raw[key]
        }
    }

    return out
}

function mergeHeaders(a, b) {
    return Object.assign({}, normalizeHeaders(a), normalizeHeaders(b))
}

function parseBody(response) {
    let ct = "";
    if (response.headers) {
        if (typeof response.headers.get === "function") {
            ct = response.headers.get("content-type") || "";
        } else {
            // Case-insensitive lookup for plain objects
            const key = Object.keys(response.headers).find(k => k.toLowerCase() === "content-type");
            if (key) ct = response.headers[key] || "";
        }
    }

    const raw = typeof response.text === "function" ? response.text() : response.body;

    if (ct.toLowerCase().includes("application/json")) {
        try {
            return typeof raw === "string" ? JSON.parse(raw) : raw;
        } catch (_) {
            return raw;
        }
    }

    return raw;
}

function sleep(ms) {
    if (typeof t !== "undefined" && t.time && t.time.sleep) {
        t.time.sleep(ms)
    }
}

// ---------------------------------------------------------------------------
//  Interceptor Manager
// ---------------------------------------------------------------------------

class InterceptorManager {
    constructor() {
        this._handlers = []
    }

    use(fulfilled, rejected) {
        this._handlers.push({ fulfilled, rejected: rejected || null })
        return this._handlers.length - 1
    }

    eject(id) {
        if (this._handlers[id]) this._handlers[id] = null
    }

    _run(value) {
        for (const h of this._handlers) {
            if (h === null) continue
            try {
                value = h.fulfilled(value)
            } catch (err) {
                if (h.rejected) value = h.rejected(err)
                else throw err
            }
        }
        return value
    }
}

// ---------------------------------------------------------------------------
//  OrbitHttp Client
// ---------------------------------------------------------------------------

class OrbitHttp {
    constructor(defaults = {}) {
        this.defaults = {
            baseURL: defaults.baseURL || "",
            headers: defaults.headers || {},
            timeout: defaults.timeout || 0,
        }

        this.interceptors = {
            request: new InterceptorManager(),
            response: new InterceptorManager(),
        }
    }

    // --- Core request method ---

    request(configOrURL, extra) {
        let config

        if (typeof configOrURL === "string") {
            config = Object.assign({}, extra || {}, { url: configOrURL })
        } else {
            config = Object.assign({}, configOrURL)
        }

        // Merge defaults
        config.headers = mergeHeaders(this.defaults.headers, config.headers)
        config.baseURL = config.baseURL || this.defaults.baseURL
        config.timeout =
            config.timeout !== undefined ? config.timeout : this.defaults.timeout

        // Run request interceptors
        config = this.interceptors.request._run(config)

        // Build URL
        const url = buildURL(config.baseURL, config.url, config.params)
        const method = (config.method || "GET").toUpperCase()

        // Prepare fetch options
        const fetchOpts = {
            method,
            headers: config.headers,
        }

        if (config.timeout && config.timeout > 0) {
            fetchOpts.timeout = config.timeout
        }

        // Auto-serialize body
        if (
            config.data !== undefined &&
            config.data !== null &&
            method !== "GET" &&
            method !== "HEAD"
        ) {
            if (typeof config.data === "object") {
                fetchOpts.body = JSON.stringify(config.data)
                if (!fetchOpts.headers["content-type"]) {
                    fetchOpts.headers["content-type"] = "application/json"
                }
            } else {
                fetchOpts.body = String(config.data)
            }
        }

        // Retry logic
        const maxRetries = config.retry && config.retry > 0 ? config.retry : 0
        let lastError = null
        let raw = null

        for (let attempt = 0; attempt <= maxRetries; attempt++) {
            try {
                raw = drift(fetch(url, fetchOpts))

                // Retry on 5xx
                if (raw.status >= 500 && attempt < maxRetries) {
                    sleep(Math.min(1000 * Math.pow(2, attempt), 10000))
                    continue
                }

                break
            } catch (err) {
                // IMPORTANT: Let Titan's async orchestration signal bubble up
                if (err && err.message === "__SUSPEND__") {
                    throw err
                }

                lastError = err

                if (attempt < maxRetries) {
                    sleep(Math.min(1000 * Math.pow(2, attempt), 10000))
                    continue
                }

                throw new Error(
                    `[orbit-http] Network error after ${maxRetries + 1} attempt(s): ${err.message}`
                )
            }
        }

        if (!raw && lastError) {
            throw new Error(`[orbit-http] Request failed: ${lastError.message}`)
        }

        // Build response
        let res = {
            data: parseBody(raw),
            status: raw.status,
            headers: normalizeHeaders(raw.headers),
            ok: raw.ok !== undefined ? raw.ok : raw.status >= 200 && raw.status < 300,
        }

        // Run response interceptors
        res = this.interceptors.response._run(res)

        return res
    }

    // --- Convenience methods ---

    get(url, config) {
        return this.request(Object.assign({}, config, { url, method: "GET" }))
    }

    post(url, data, config) {
        return this.request(
            Object.assign({}, config, { url, method: "POST", data })
        )
    }

    put(url, data, config) {
        return this.request(
            Object.assign({}, config, { url, method: "PUT", data })
        )
    }

    patch(url, data, config) {
        return this.request(
            Object.assign({}, config, { url, method: "PATCH", data })
        )
    }

    delete(url, config) {
        return this.request(Object.assign({}, config, { url, method: "DELETE" }))
    }
}

// ---------------------------------------------------------------------------
//  Factory + Default Instance
// ---------------------------------------------------------------------------

function create(defaults) {
    return new OrbitHttp(defaults)
}

const orbit = create()

const http = {
    create,
    request: orbit.request.bind(orbit),
    get: orbit.get.bind(orbit),
    post: orbit.post.bind(orbit),
    put: orbit.put.bind(orbit),
    patch: orbit.patch.bind(orbit),
    delete: orbit.delete.bind(orbit),
    interceptors: orbit.interceptors,
}

registerExtension("orbit-http", http)

export { create }
export default http