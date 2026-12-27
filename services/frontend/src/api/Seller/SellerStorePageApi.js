import axiosClient from "./axiosClient";

const SellerStorePageApi = {
    getStore: async () => {
        const res = await axiosClient.get("/seller/store");
        return res.data;
    },

    updateStore: async (data) => {
        const res = await axiosClient.put("/seller/store", data);
        return res.data;
    },

    updateAvatar: async (file) => {
        const formData = new FormData();
        formData.append("avatar", file);

        const res = await axiosClient.post("/seller/store/avatar", formData, {
            headers: {
                "Content-Type": "multipart/form-data",
            },
        });
        return res.data;
    },
};

export default SellerStorePageApi;
