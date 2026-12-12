import { useEffect, useState } from "react";

export function useAsyncData(loader, deps = []) {
    const [reloadCount, setReloadCount] = useState(0);
    const [result, setResult] = useState({ key: null, data: null, error: null });

    const key = `${JSON.stringify(deps)}#${reloadCount}`;

    useEffect(() => {
        let cancelled = false;
        loader()
            .then((data) => {
                if (!cancelled) setResult({ key, data, error: null });
            })
            .catch((error) => {
                if (!cancelled) setResult((prev) => ({ key, data: prev.data, error }));
            });
        return () => {
            cancelled = true;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [key]);

    return {
        data: result.data,
        error: result.key === key ? result.error : null,
        loading: result.key !== key,
        reload: () => setReloadCount((n) => n + 1),
    };
}
