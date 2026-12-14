const { execFileSync } = require("node:child_process");

// Electron Builder hook that VMP signs the app through castLabs EVS.
// The commands and flags used here come from https://github.com/castlabs/electron-releases/wiki/EVS
// `context` contains build metadata such as the output directory and target platform.
exports.default = async function (context) {
  const { appOutDir, electronPlatformName } = context;

  // Only run EVS signing for macOS and Windows builds.
  // Skip Linux and any other unsupported targets.
  if (!["darwin", "win32"].includes(electronPlatformName)) {
    console.log(`Skipping EVS signing for ${electronPlatformName}`);
    return;
  }

  // Feature flag: signing only happens when explicitly enabled (the release workflow).
  // Local builds skip it.
  const enableEvs = process.env.ENABLE_EVS_SIGNING === "true";
  if (!enableEvs) {
    console.log(`Skipping EVS signing for ${electronPlatformName} (ENABLE_EVS_SIGNING != true)`);
    return;
  }

  // Log the directory that will be passed to the EVS signing tool.
  console.log("EVS signing appOutDir =", appOutDir);

  // Use `py -3` on Windows and `python3` on macOS.
  const python = electronPlatformName === "win32" ? "py" : "python3";

  // Build the Python command arguments for castLabs EVS package signing.
  // Windows uses the Python launcher (`py`) so `-3` is required to force Python 3.
  const args =
    electronPlatformName === "win32"
      ? ["-3", "-m", "castlabs_evs.vmp", "-n", "sign-pkg", appOutDir]
      : ["-m", "castlabs_evs.vmp", "-n", "sign-pkg", appOutDir];

  // Run the signing command synchronously so the build waits for completion.
  // `stdio: "inherit"` forwards output directly to the current process for visibility.
  // No credentials are passed: `castlabs_evs.account reauth` has to run first, it caches
  // the authorization tokens that `sign-pkg` uses. With `-n` a missing token fails the
  // build instead of prompting, so an enabled build is never silently left unsigned.
  execFileSync(python, args, { stdio: "inherit" });
};
