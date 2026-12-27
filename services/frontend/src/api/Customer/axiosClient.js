import axios from "axios";

// URL trỏ tới Backend Laravel (cấu hình trong services/frontend/.env)
// VD: VITE_API_URL=http://localhost:8000/api
const axiosClient = axios.create({
    baseURL: import.meta.env.VITE_API_URL || "http://localhost:8000/api",
    headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
    },
});

export default axiosClient;