const { body, param } = require("express-validator");

const MAX_INT = 2147483647;

function validateId() {
  return [
    param("file_id")
      .trim()
      .isInt({ min: 1, max: MAX_INT })
      .withMessage("Invalid id"),
  ];
}

function validateUpdateFile() {
  return [
    body("file_id")
      .trim()
      .isInt({ min: 1, max: MAX_INT })
      .withMessage("Invalid id"),
    body("file_name")
      .isString()
      .withMessage("The file name must be a string")
      .bail()
      .trim()
      .notEmpty()
      .withMessage("The file name cannot be empty")
      .bail()
      .isLength({min: 1, max: 512})
      .withMessage("The file name length must be between 1 and 512 characters")
  ];
}

function validateShareFile() {
  return [
    body("file_id")
      .trim()
      .isInt({ min: 1, max: MAX_INT })
      .withMessage("Invalid id"),
    body("expiration_days")
      .trim()
      .isInt({ min: 1, max: 30 })
      .withMessage("Invalid expiration days"),
  ];
}

function validateUploadFile() {
  return [
    body("folder_id")
      .optional({ values: "falsy" })
      .trim()
      .isInt({ min: 1, max: MAX_INT })
      .withMessage("Invalid id"),
  ];
}

function validateDownloadSharedFile() {
  return [
    param("uuid")
    .isString()
    .withMessage("Identifier must be a string")
    .bail()
    .trim()
    .notEmpty()
    .withMessage("The identifier cannot be empty")
    .bail()
    .isUUID()
    .withMessage("Invalid identifier")
  ];
}

module.exports = {
  validateId,
  validateUpdateFile,
  validateShareFile,
  validateUploadFile,
  validateDownloadSharedFile,
};
