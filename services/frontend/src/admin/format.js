const vnd = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" });
const dateTime = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" });

export const formatVND = value => vnd.format(value);
export const formatDateTime = value => dateTime.format(new Date(value));
