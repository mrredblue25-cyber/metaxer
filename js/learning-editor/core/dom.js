export const dom = new Proxy({}, {
    get(_target, property) {
        if (typeof property !== "string") return undefined;
        return document.getElementById(property);
    }
});
