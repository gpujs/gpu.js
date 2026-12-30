const { assert, skip, test, module: describe } = require('qunit');
const { GPU } = require('../../src');

describe('internal: recursive functions');

// GLSL and WGSL forbid recursion, but the cpu and webasm backends run it, so
// ordering functions by their dependencies has to terminate on a cyclic graph
const settings = { argumentTypes: { x: 'Number' }, returnType: 'Number' };

function selfRecursion(mode) {
  const gpu = new GPU({ mode });
  gpu.addFunction(function countDown(x) {
    if (x < 1) return 0;
    return countDown(x - 1) + 1;
  }, settings);
  const kernel = gpu.createKernel(function() {
    return countDown(3);
  }, { output: [1] });
  assert.equal(kernel()[0], 3);
  gpu.destroy();
}

function mutualRecursion(mode) {
  const gpu = new GPU({ mode });
  gpu.addFunction(function isEven(x) {
    if (x < 1) return 1;
    return isOdd(x - 1);
  }, settings);
  gpu.addFunction(function isOdd(x) {
    if (x < 1) return 0;
    return isEven(x - 1);
  }, settings);
  const kernel = gpu.createKernel(function() {
    return isEven(this.thread.x);
  }, { output: [4] });
  assert.deepEqual(Array.from(kernel()), [1, 0, 1, 0]);
  gpu.destroy();
}

test('self recursion cpu', () => {
  selfRecursion('cpu');
});

(GPU.isWebAssemblySupported ? test : skip)('self recursion webasm', () => {
  selfRecursion('webasm');
});

test('mutual recursion cpu', () => {
  mutualRecursion('cpu');
});

(GPU.isWebAssemblySupported ? test : skip)('mutual recursion webasm', () => {
  mutualRecursion('webasm');
});
