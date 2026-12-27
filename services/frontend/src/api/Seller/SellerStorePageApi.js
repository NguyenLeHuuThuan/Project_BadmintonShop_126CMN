import axiosClient from "./axiosClient";

const SellerStorePageApi = {
    getStore: async (sellerId) => {
        const params = sellerId ? { seller_id: sellerId } : {};
        const res = await axiosClient.get("/seller/store", { params });
        return res.data;
    },

    updateStore: async (data, sellerId) => {
        const payload = sellerId ? { ...data, seller_id: sellerId } : data;
        const res = await axiosClient.put("/seller/store", payload);
        return res.data;
    },

    updateAvatar: async (file, sellerId) => {
        const formData = new FormData();
        formData.append("avatar", file);
        if (sellerId) {
            formData.append("seller_id", sellerId);
        }

        const res = await axiosClient.post("/seller/store/avatar", formData, {
            headers: {
                "Content-Type": "multipart/form-data",
            },
        });
        return res.data;
    },
};

export default SellerStorePageApi;
