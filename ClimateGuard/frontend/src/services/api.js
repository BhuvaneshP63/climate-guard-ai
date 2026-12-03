const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "";

export function buildApiUrl(path) {
    return `${API_BASE_URL}${path}`;
}

export async function fetchJson(
    url,
    options = undefined,
    errorMessage = "Request failed."
) {
    try {
        const response = await fetch(url, options);

        let data = null;

        try {
            data = await response.json();
        } catch {
            data = null;
        }

        if (!response.ok) {
            throw new Error(
                data?.error ||
                data?.message ||
                `${errorMessage} (${response.status})`
            );
        }

        return data;
    } catch (error) {
        if (error instanceof Error) {
            throw error;
        }

        throw new Error(errorMessage, { cause: error });
    }
}


// ================================
// LOCATION SEARCH
// ================================

export async function searchLocation(query) {
    if (!query?.trim()) {
        return {
            count: 0,
            query: "",
            results: []
        };
    }

    const url = buildApiUrl(
        `/search-location?q=${encodeURIComponent(
            query.trim()
        )}`
    );

    return fetchJson(
        url,
        undefined,
        "Location search failed."
    );
}
