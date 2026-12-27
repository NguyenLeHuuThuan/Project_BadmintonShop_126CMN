const baseUrl = "https://provinces.open-api.vn/api/v2/";

async function getLocations(path, signal, key) {
    const response = await fetch(baseUrl + path, { signal, credentials: "omit" });
    if (!response.ok) throw new Error("Không tải được danh mục địa chỉ.");
    const payload = await response.json();
    const locations = key ? payload[key] : payload;
    if (!Array.isArray(locations) || !locations.length) throw new Error("Danh mục địa chỉ đang trống.");
    return locations;
}

export const locationApi = {
    provinces: (_, signal) => getLocations("p/", signal),
    wards: (province, signal) => province === null
        ? Promise.resolve([])
        : getLocations("p/" + encodeURIComponent(province) + "?depth=2", signal, "wards"),
};
