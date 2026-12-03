// Deterministic Web Locks and localStorage test doubles shared by simulated browser tabs.
export function makePosLockManager() {
  const tails = new Map();
  return {
    async request(name, options, callback) {
      const previous = tails.get(name);
      if (previous && options.ifAvailable) return callback(null);
      let release;
      const done = new Promise(resolve => { release = resolve; });
      tails.set(name, done);
      try {
        if (previous) await previous;
        return await callback({ name, mode: "exclusive" });
      } finally {
        if (tails.get(name) === done) tails.delete(name);
        release();
      }
    },
  };
}

export function makePosLocalStorage(data = new Map()) {
  return {
    getItem(key) {
      const value = data.get(String(key));
      return value === undefined ? null : value;
    },
    setItem(key, value) {
      data.set(String(key), String(value));
    },
    removeItem(key) {
      data.delete(String(key));
    },
    key(index) {
      return [...data.keys()][index] ?? null;
    },
    get length() {
      return data.size;
    },
  };
}
