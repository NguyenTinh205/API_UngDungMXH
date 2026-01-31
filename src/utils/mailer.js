const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
  host: process.env.MAIL_HOST,
  port: process.env.MAIL_PORT,
  secure: false,
  auth: {
    user: process.env.MAIL_USER,
    pass: process.env.MAIL_PASS,
  },
});

const sendOTPEmail = async (toEmail, otp) => {
  await transporter.sendMail({
    from: `"Undisc." <${process.env.MAIL_USER}>`,
    to: toEmail,
    subject: "Mã xác thực OTP",
    html: `
      <h2>Xác thực email</h2>
      <p>Mã OTP của bạn là:</p>
      <h1 style="color: blue">${otp}</h1>
      <p>Mã có hiệu lực trong 5 phút</p>
    `,
  });
};

module.exports = { sendOTPEmail };
