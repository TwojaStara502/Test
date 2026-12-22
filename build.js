const esbuild = require("esbuild");
const fs = require("fs");
const crypto = require("crypto");

fs.mkdirSync("dist/template", { recursive: true });

const vendettaPlugin = {
  name: "vendetta",
  setup(build) {
    build.onResolve({ filter: /^@vendetta\// }, (args) => ({
      path: args.path.slice(10).split("/").join("."),
      namespace: "vendetta",
    }));
    build.onLoad({ filter: /.*/, namespace: "vendetta" }, (args) => ({
      contents: `module.exports = vendetta.${args.path};`,
      loader: "js",
    }));
    build.onResolve({ filter: /^(react|react-native)$/ }, (args) => ({
      path: args.path,
      namespace: "rn",
    }));
    build.onLoad({ filter: /.*/, namespace: "rn" }, (args) => ({
      contents:
        args.path === "react"
          ? "module.exports = vendetta.metro.common.React;"
          : "module.exports = vendetta.metro.common.ReactNative;",
      loader: "js",
    }));
  },
};

esbuild.buildSync({
  entryPoints: ["plugins/template/src/index.ts"],
  bundle: true,
  format: "iife",
  globalName: "plugin",
  footer: { js: "plugin.default;" },
  plugins: [vendettaPlugin],
  outfile: "dist/template/index.js",
});

const code = fs.readFileSync("dist/template/index.js");
const hash = crypto.createHash("sha256").update(code).digest("hex");
const manifest = JSON.parse(fs.readFileSync("plugins/template/manifest.json", "utf8"));
manifest.main = "index.js";
manifest.hash = hash;

fs.writeFileSync("dist/template/manifest.json", JSON.stringify(manifest, null, 2));
console.log("Build completed successfully!");
