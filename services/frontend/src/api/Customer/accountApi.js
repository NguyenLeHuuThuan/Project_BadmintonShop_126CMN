import { readAccount, submitAuth } from "../authApi";

export const profileApi = {
    update: fields => submitAuth("profile", fields),
    sendEmailCodes: email => submitAuth("profile/email", { email }),
    verifyEmail: codes => submitAuth("profile/email/verify", codes),
};

export const passwordApi = {
    update: fields => submitAuth("profile/password", fields),
};

export const addressApi = {
    list: signal => readAccount("addresses", undefined, signal),
    save: (id, fields) => submitAuth(id ? "addresses/" + id : "addresses", fields, id ? "patch" : "post"),
    makeDefault: id => submitAuth("addresses/" + id + "/default", {}, "patch"),
    remove: id => submitAuth("addresses/" + id, undefined, "delete"),
};

export const orderApi = {
    list: (params, signal) => readAccount("orders", params, signal),
    cancel: (id, reason) => submitAuth("orders/" + id + "/cancel", { reason }),
    reorder: id => submitAuth("orders/" + id + "/reorder"),
};

export const reviewApi = {
    list: (params, signal) => readAccount("reviews", params, signal),
    create: (item, fields) => submitAuth("orders/" + item.order_id + "/reviews/" + item.product_id, fields),
    update: (id, fields) => submitAuth("reviews/" + id, fields, "patch"),
    remove: id => submitAuth("reviews/" + id, undefined, "delete"),
};

export function emitCartUpdated(totalQuantity) {
    if (typeof window === "undefined") return;
    window.dispatchEvent(
        new CustomEvent("cart:updated", {
            detail: { totalQuantity },
        })
    );
}

export const cartApi = {
    list: signal => readAccount("cart", undefined, signal),
    add: (productId, quantity = 1, productVariantId = null) =>
        submitAuth("cart", {
            product_id: productId,
            quantity,
            ...(productVariantId ? { product_variant_id: productVariantId } : {}),
        }, "post"),
    update: (id, quantity) => submitAuth("cart/" + id, { quantity }, "patch"),
    remove: id => submitAuth("cart/" + id, undefined, "delete"),
};
