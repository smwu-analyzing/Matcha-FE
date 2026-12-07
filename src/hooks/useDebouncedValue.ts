import { useEffect, useState } from "react";

// 값이 delay(ms) 동안 안 바뀌면 그때 반영해요 (검색어 입력 중 요청을 줄이려고)
export function useDebouncedValue<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);

  return debounced;
}
