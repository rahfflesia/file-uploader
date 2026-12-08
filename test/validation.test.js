const assert = require("node:assert/strict");
const { test } = require("node:test");

if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL = "postgresql://test:test@localhost:5432/test";
}

const User = require("../models/User");
const originalFindUserByEmail = User.findUserByEmail;
User.findUserByEmail = async () => null;

const Folder = require("../models/Folder");
const originalGetFolder = Folder.getFolder;
const originalCreateFolder = Folder.createFolder;
const originalUpdateFolderName = Folder.updateFolderName;
const originalGetFolderHistory = Folder.getFolderHistory;
const File = require("../models/File");
const originalGetFileDetails = File.getFileDetails;
const originalDeleteFile = File.deleteFile;
const originalUpdateFileName = File.updateFileName;
const originalGetSharedFileHistory = File.getSharedFileHistory;
const fileController = require("../controllers/fileController");
const folderController = require("../controllers/folderController");
const { validationResult } = require("express-validator");
const { validateSignUp } = require("../validators/authValidators");
const {
  validateId,
  validateShareFile,
  validateUpdateFile,
} = require("../validators/fileValidators");
const {
  validateCreateFolder,
  validateDownloadFolder,
  validateShareFolder,
  validateUpdateFolder,
} = require("../validators/folderValidators");

async function getValidationErrors(chains, data) {
  const req = {
    body: data.body || {},
    params: data.params || {},
    query: data.query || {},
  };

  for (const chain of chains) {
    await chain.run(req);
  }

  return validationResult(req).array();
}

function makeRequest(body = {}) {
  return {
    body,
    params: {},
    query: {},
    session: { passport: { user: 10 } },
    flash() {},
  };
}

function makeResponse() {
  return {
    redirect(location) {
      this.location = location;
      return this;
    },
  };
}

function signupData(overrides = {}) {
  return {
    first_name: "Ana",
    last_name: "Lopez",
    email: "ana@example.com",
    password: "password1",
    confirmed_password: "password1",
    ...overrides,
  };
}

test("signup lengths match the database column limits", async () => {
  const domainAt254 = `${"a".repeat(63)}.${"b".repeat(63)}.${"c".repeat(61)}`;
  const emailAt254 = `${"x".repeat(64)}@${domainAt254}`;
  const accepted = await getValidationErrors(validateSignUp(), {
    body: signupData({
      first_name: "A".repeat(255),
      last_name: "B".repeat(255),
      email: emailAt254,
    }),
  });

  assert.deepEqual(accepted, []);

  const rejected = await getValidationErrors(validateSignUp(), {
    body: signupData({
      first_name: "A".repeat(256),
      last_name: "B".repeat(256),
      email: `${emailAt254}x`,
    }),
  });

  assert.deepEqual(
    new Set(rejected.map((error) => error.path)),
    new Set(["first_name", "last_name", "email"]),
  );
});

test("file IDs are capped to Prisma Int and update requires an ID", async () => {
  const maximumId = await getValidationErrors(validateId(), {
    params: { file_id: "2147483647" },
  });
  const tooLargeId = await getValidationErrors(validateId(), {
    params: { file_id: "2147483648" },
  });
  const missingUpdateId = await getValidationErrors(validateUpdateFile(), {
    body: { file_name: "new-name.txt" },
  });

  assert.deepEqual(maximumId, []);
  assert.equal(tooLargeId[0].path, "file_id");
  assert.equal(missingUpdateId[0].path, "file_id");
});

test("folder names reject path separators and traversal components", async () => {
  const createErrors = await getValidationErrors(validateCreateFolder(), {
    body: { folder_name: "../outside" },
  });
  const updateErrors = await getValidationErrors(validateUpdateFolder(), {
    body: { folder_id: "1", folder_name: "nested\\outside" },
  });

  assert.equal(createErrors[0].path, "folder_name");
  assert.equal(updateErrors[0].path, "folder_name");
});

test("root-folder lookup handles missing parents and cycles", async (t) => {
  const folders = {
    1: { folder_id: 1, parent_folder_id: null },
    2: { folder_id: 2, parent_folder_id: 1 },
    3: { folder_id: 3, parent_folder_id: 2 },
    4: { folder_id: 4, parent_folder_id: 5 },
    5: { folder_id: 5, parent_folder_id: 4 },
    6: { folder_id: 6, parent_folder_id: 99 },
  };
  Folder.getFolder = async (id) => folders[id] || null;
  t.after(() => {
    Folder.getFolder = originalGetFolder;
    User.findUserByEmail = originalFindUserByEmail;
  });

  assert.equal(await Folder.getRootFolderId(3), 1);
  await assert.rejects(Folder.getRootFolderId(4), /Cycle detected/);
  await assert.rejects(Folder.getRootFolderId(6), /missing folder/);
});

test("folder update checks the requested folder and handles missing records", async (t) => {
  let lookedUpId;
  Folder.getFolder = async (id) => {
    lookedUpId = id;
    return { folder_id: 20, user_id: 10, parent_folder_id: null };
  };
  Folder.updateFolderName = async (data) => ({
    ...data,
    parent_folder_id: null,
  });
  t.after(() => {
    Folder.getFolder = originalGetFolder;
    Folder.updateFolderName = originalUpdateFolderName;
  });

  const req = makeRequest({ folder_id: "20", folder_name: "renamed" });
  for (const chain of validateUpdateFolder()) {
    await chain.run(req);
  }
  const res = makeResponse();

  await folderController.updateFolderName(req, res, assert.fail);

  assert.equal(lookedUpId, "20");
  assert.equal(res.location, "/dashboard");
});

test("file update refuses to change a file owned by another user", async (t) => {
  File.getFileDetails = async () => ({ file_id: 21, user_id: 99 });
  File.updateFileName = async () => {
    assert.fail("A file owned by another user must not be updated");
  };
  t.after(() => {
    File.getFileDetails = originalGetFileDetails;
    File.updateFileName = originalUpdateFileName;
  });

  const req = makeRequest({ file_id: "21", file_name: "renamed.txt" });
  for (const chain of validateUpdateFile()) {
    await chain.run(req);
  }
  const res = makeResponse();

  await fileController.updateFileName(req, res, assert.fail);

  assert.equal(res.location, "/dashboard");
});

test("file deletion refuses files owned by another user", async (t) => {
  File.getFileDetails = async () => ({ file_id: 21, user_id: 99 });
  File.deleteFile = async () => {
    assert.fail("A file owned by another user must not be deleted");
  };
  t.after(() => {
    File.getFileDetails = originalGetFileDetails;
    File.deleteFile = originalDeleteFile;
  });

  const req = makeRequest();
  req.params.file_id = "21";
  for (const chain of validateId()) {
    await chain.run(req);
  }
  const res = makeResponse();

  await fileController.deleteFile(req, res, assert.fail);

  assert.equal(res.location, "/dashboard");
});

test("folder creation refuses a parent owned by another user", async (t) => {
  Folder.getFolder = async () => ({ folder_id: 30, user_id: 99 });
  Folder.createFolder = async () => {
    assert.fail("A folder must not be created under another user's folder");
  };
  t.after(() => {
    Folder.getFolder = originalGetFolder;
    Folder.createFolder = originalCreateFolder;
  });

  const req = makeRequest({
    folder_name: "child",
    parent_folder_id: "30",
  });
  for (const chain of validateCreateFolder()) {
    await chain.run(req);
  }
  const res = makeResponse();

  await folderController.createFolder(req, res, assert.fail);

  assert.equal(res.location, "/dashboard");
});

test("sharing refuses files and folders owned by another user", async (t) => {
  File.getFileDetails = async () => ({ file_id: 21, user_id: 99 });
  File.getSharedFileHistory = async () => {
    assert.fail("A foreign file must not be shared");
  };
  Folder.getFolder = async () => ({ folder_id: 30, user_id: 99 });
  Folder.getFolderHistory = async () => {
    assert.fail("A foreign folder must not be shared");
  };
  t.after(() => {
    File.getFileDetails = originalGetFileDetails;
    File.getSharedFileHistory = originalGetSharedFileHistory;
    Folder.getFolder = originalGetFolder;
    Folder.getFolderHistory = originalGetFolderHistory;
  });

  const fileReq = makeRequest({ file_id: "21", expiration_days: "7" });
  for (const chain of validateShareFile()) {
    await chain.run(fileReq);
  }
  const fileRes = makeResponse();
  await fileController.shareFile(fileReq, fileRes, assert.fail);
  assert.equal(fileRes.location, "/dashboard");

  const folderReq = makeRequest({ folder_id: "30", expiration_days: "7" });
  for (const chain of validateShareFolder()) {
    await chain.run(folderReq);
  }
  const folderRes = makeResponse();
  await folderController.shareFolder(folderReq, folderRes, assert.fail);
  assert.equal(folderRes.location, "/dashboard");
});

test("folder download refuses a folder owned by another user", async (t) => {
  Folder.getFolder = async () => ({ folder_id: 30, user_id: 99 });
  t.after(() => {
    Folder.getFolder = originalGetFolder;
  });

  const req = makeRequest();
  req.params.folder_id = "30";
  for (const chain of validateDownloadFolder()) {
    await chain.run(req);
  }
  const res = makeResponse();

  await folderController.downloadFolder(req, res, assert.fail);

  assert.equal(res.location, "/dashboard");
});
