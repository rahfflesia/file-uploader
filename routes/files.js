const express = require("express");
const file = express();
const multer = require("multer");
const storage = multer.memoryStorage();
const upload = multer({
  storage: storage,
  limits: { fileSize: 100 * 1024 * 1024 },
});

function handleUploadError(err, req, res, next) {
  if (!(err instanceof multer.MulterError)) {
    return next(err);
  }

  req.flash(
    "error",
    err.code === "LIMIT_FILE_SIZE"
      ? "The file exceeds the 100 MB upload limit"
      : "The uploaded file could not be processed",
  );
  return res.redirect("/dashboard");
}
const cloudinary = require("cloudinary").v2;
const { isAuthenticated } = require("../middleware/authMiddleware");
const {
  validateId,
  validateShareFile,
  validateUpdateFile,
  validateUploadFile,
  validateDownloadSharedFile,
} = require("../validators/fileValidators");

const fileController = require("../controllers/fileController");

const downloadSharedFileValidators = validateDownloadSharedFile();
file.get("/shared/download/:uuid", [...downloadSharedFileValidators] ,fileController.downloadSharedFile); 

file.use(isAuthenticated);

cloudinary.config({
  cloud_name: process.env.CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const uploadFileValidators = validateUploadFile();

file.post(
  "/upload",
  upload.single("archivo"),
  handleUploadError,
  [...uploadFileValidators],
  fileController.uploadFile,
);

const idValidators = validateId();

file.get("/delete/:file_id", [...idValidators], fileController.deleteFile);

file.get("/details/:file_id", [...idValidators], fileController.getFileDetails);

file.get(
  "/update/:file_id",
  [...idValidators],
  fileController.getUpdateFileNameView,
);

const updateFileValidators = validateUpdateFile();

file.post("/update", [...updateFileValidators], fileController.updateFileName);

const shareFileValidators = validateShareFile();

file.post("/share", [...shareFileValidators], fileController.shareFile);

file.get("/download/:file_id", [...idValidators], fileController.downloadFile);

module.exports = file;
