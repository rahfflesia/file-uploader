const { param, body, query } = require("express-validator");

const MAX_INT = 2147483647;

function validateFolderName() {
  return body("folder_name")
    .isString()
    .withMessage("The folder name must be a string")
    .bail()
    .trim()
    .notEmpty()
    .withMessage("The folder name cannot be empty")
    .bail()
    .isLength({ min: 1, max: 128 })
    .withMessage("The folder name must be between 1 and 128 characters")
    .bail()
    .custom(
      (name) =>
        name !== "." && name !== ".." && !/[\\/\u0000-\u001f]/.test(name),
    )
    .withMessage(
      "The folder name cannot contain path separators or control characters",
    );
}

function validateGetSharedFolder() {
  return [
    query("q")
    .optional({ values: "undefined" })
    .isString()
    .withMessage("Invalid search term")
    .bail()
    .trim()
    .notEmpty()
    .withMessage("The search term cannot be empty")
    .bail()
    .isLength({min: 1, max: 2048})
    .withMessage("The search term is too long"),
    param("uuid")
      .isString()
      .withMessage("The link identifier must be a string")
      .bail()
      .trim()
      .notEmpty()
      .withMessage("The link identifier cannot be empty")
      .bail()
      .isUUID()
      .withMessage("The link identifier is not valid"),
  ];
}

function validateCreateFolder() {
  return [
    body("parent_folder_id")
      .optional({ values: "falsy" })
      .trim()
      .isInt({ min: 1, max: MAX_INT })
      .withMessage("The parent folder id must be a positive integer")
      .bail(),
    validateFolderName(),
  ];
}

function validateGetFolderFiles() {
  return [
    param("folder_id")
      .isInt({ min: 1, max: MAX_INT })
      .withMessage("Invalid folder id")
      .bail()
      .trim()
      .notEmpty()
      .withMessage("The id cannot be empty"),  
    query("q")
    .optional({values: "undefined"}) 
    .isString().withMessage("Invalid search term").bail()     
    .trim()
    .notEmpty()
    .withMessage("The search term cannot be empty")
    .bail()
    .isLength({min: 1, max: 2048})
    .withMessage("The search term is too long")
  ];
}

function validateDeleteFolder() {
  return [
    param("folder_id")
      .isInt({ min: 1, max: MAX_INT })
      .withMessage("Invalid folder id")
      .bail()
      .trim()
      .notEmpty()
      .withMessage("The id cannot be empty"),
  ];
}

function validateShareFolder() {
  return [
    body("expiration_days")
      .isInt({ min: 1, max: 30 })
      .withMessage("Invalid expiration days")
      .bail()
      .trim()
      .notEmpty()
      .withMessage("The expiration days cannot be empty"),
    body("folder_id")
      .isInt({ min: 1, max: MAX_INT })
      .withMessage("Invalid folder id")
      .bail()
      .trim()
      .notEmpty()
      .withMessage("The id cannot be empty"),
  ];
}

function validateUpdateFolder() {
  return [
    body("folder_id")
      .trim()
      .isInt({ min: 1, max: MAX_INT })
      .withMessage("Invalid id")
      .bail(),
    validateFolderName(),
  ];
}

function validateUpdateFolderView() {
  return [
    param("folder_id")
      .isInt({ min: 1, max: MAX_INT })
      .withMessage("Invalid id")
      .bail()
      .trim()
      .notEmpty()
      .withMessage("The id cannot be empty"),
  ];
}

function validateDownloadFolder() {
  return [
    param("folder_id")
      .isInt({ min: 1, max: MAX_INT })
      .withMessage("Invalid id")
      .bail()
      .trim()
      .notEmpty()
      .withMessage("The id cannot be empty"),
  ];
}

function validateDownloadSharedFolder() {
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
  validateGetSharedFolder,
  validateCreateFolder,
  validateGetFolderFiles,
  validateDeleteFolder,
  validateShareFolder,
  validateUpdateFolder,
  validateUpdateFolderView,
  validateDownloadFolder,
  validateDownloadSharedFolder,
};
