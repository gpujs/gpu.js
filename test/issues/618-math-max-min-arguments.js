const { assert, skip, test, module: describe } = require('qunit');
const { GPU } = require('../../src');

describe('issue #618 Math.max and Math.min argument count');

// GLSL and WGSL take exactly two arguments, JavaScript takes more or fewer.

const MODES = [
  ['cpu', true],
  ['webgl', GPU.isWebGLSupported],
  ['webgl2', GPU.isWebGL2Supported],
  ['headlessgl', GPU.isHeadlessGLSupported],
  ['webasm', GPU.isWebAssemblySupported],
];

const a = [1, 9, 3, -4];
const b = [5, 2, 3, -1];

// each kernel is also run as plain JavaScript, for the expected values
const KERNELS = {
  'one argument': function(a, b) {
    return Math.max(a[this.thread.x]) - Math.min(b[this.thread.x] + 1) * 2;
  },
  'three arguments': function(a, b) {
    return Math.max(a[this.thread.x], b[this.thread.x], 4) * 100 + Math.min(a[this.thread.x], b[this.thread.x], 2);
  },
  'five arguments, the result in the last': function(a, b) {
    return Math.max(-9, -8, -7, a[this.thread.x], b[this.thread.x]) * 100 + Math.min(9, 8, 7, a[this.thread.x], b[this.thread.x]);
  },
  'integers and literals': function(a, b) {
    return Math.max(0, 1, 2) * 100 + Math.max(this.thread.x, 1, a[this.thread.x]) * 10 + Math.min(3, this.thread.x, 2);
  },
  'nested calls': function(a, b) {
    return Math.max(Math.min(a[this.thread.x], 4, 6), Math.max(b[this.thread.x]), Math.min(1, 2, 3));
  },
  'an index clamped with literals': function(a, b) {
    return a[Math.min(this.thread.x, 2, 3)] * 100 + b[Math.max(this.thread.x, 1)] * 10 + a[Math.max(2)];
  },
  'a bitwise operand': function(a, b) {
    return Math.max(6, 1, 2) & 3;
  },
  'a ternary with a literal in an index': function(a, b) {
    return a[this.thread.x > 1 ? Math.max(1, 2) : 0] * 100 + b[this.thread.x > 1 ? 0 : Math.min(3, 1)];
  },
  'a ternary with a fraction in a bitwise operand': function(a, b) {
    return (this.thread.x > 1 ? 2.25 : Math.max(1, 3)) & 3;
  },
};

function check(assert, name, result) {
  const expected = a.map((_, x) => KERNELS[name].call({ thread: { x } }, a, b));
  assert.deepEqual(Array.from(result).map(v => Math.round(v * 1000) / 1000), expected);
}

for (const [mode, supported] of MODES) {
  for (const name in KERNELS) {
    (supported ? test : skip)(`Issue #618 - ${ name } ${ mode }`, assert => {
      const gpu = new GPU({ mode });
      const kernel = gpu.createKernel(KERNELS[name], { output: [4] });
      check(assert, name, kernel(a, b));
      gpu.destroy();
    });
  }
}

for (const name in KERNELS) {
  (GPU.isWebGPUSupported ? test : skip)(`Issue #618 - ${ name } webgpu`, async assert => {
    const adapter = await navigator.gpu.requestAdapter();
    if (!adapter) {
      if (typeof window !== 'undefined') {
        window.__webgpuRuntimeSkips = (window.__webgpuRuntimeSkips || 0) + 1;
      }
      assert.ok(true, 'navigator.gpu present but no adapter (headless/blocklisted) — runtime skip');
      return;
    }
    const gpu = new GPU({ mode: 'webgpu' });
    const kernel = gpu.createKernel(KERNELS[name], { output: [4] });
    check(assert, name, await kernel(a, b));
    gpu.destroy();
  });
}
