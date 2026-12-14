import axios from "axios";

const api = axios.create({
  baseURL: "http://10.10.3.168:3000/api/v1"
});

export default api;