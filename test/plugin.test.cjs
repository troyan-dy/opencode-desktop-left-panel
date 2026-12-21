const test = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
const path = require("node:path");

const pluginPath = path.resolve(__dirname, "..", "gui-experimental.cjs");

function loadPluginWithMockGui() {
  const Style = Symbol("Style");
  const originalLoad = Module._load;

  Module._load = function (request, parent, isMain) {
    if (request === "@opencode/plugin/gui") {
      return {
        Plugin: {
          define(definition) {
            return definition;
          },
        },
        Style,
      };
    }
    return originalLoad.call(this, request, parent, isMain);
  };

  delete require.cache[pluginPath];
  try {
    const mod = require(pluginPath);
    return { plugin: mod.default, Style };
  } finally {
    Module._load = originalLoad;
  }
}

test("does not register styles on non-desktop platforms", () => {
  const { plugin } = loadPluginWithMockGui();
  const added = [];
  plugin.setup({
    app: { platform: "web" },
    add(...args) {
      added.push(args);
    },
  });
  assert.equal(added.length, 0);
});

test("registers balanced left-panel CSS on desktop", () => {
  const { plugin, Style } = loadPluginWithMockGui();
  const added = [];
  plugin.setup({
    app: { platform: "desktop" },
    add(...args) {
      added.push(args);
    },
  });

  assert.equal(added.length, 1);
  const [kind, css] = added[0];
  assert.equal(kind, Style);
  assert.equal(typeof css, "string");
  assert.match(css, /@media\s*\(min-width:\s*768px\)/);
  assert.match(css, /\[data-slot="session-side-panel-presence"\]/);
  assert.match(css, /\[data-slot="session-review-toggle"\]/);
  assert.match(css, /\[data-component="resize-handle"\]/);

  const opens = (css.match(/\{/g) || []).length;
  const closes = (css.match(/\}/g) || []).length;
  assert.equal(opens, closes, "CSS braces should be balanced");
});
