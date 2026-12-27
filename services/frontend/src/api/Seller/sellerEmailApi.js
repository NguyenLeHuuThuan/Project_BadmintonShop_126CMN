import { submitAuth } from "../authApi";

const path = "seller/profile/email";

export const sellerEmailApi = {
  send: (email, currentPassword) => submitAuth(path, { email, current_password: currentPassword }),
  resend: () => submitAuth(path + "/resend"),
  verify: code => submitAuth(path + "/verify", { code }),
};
