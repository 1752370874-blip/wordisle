'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const macPack = path.join(os.homedir(), 'Library', 'Application Support', 'WordIsle', 'offline-v3.9.56');
const pocketFiles = ['lm_flow.onnx', 'lm_main.int8.onnx', 'encoder.onnx', 'decoder.onnx',
  'text_conditioner.onnx', 'vocab.json', 'token_scores.json', 'alba-casual.wav'];

function findModelDirectory(root, filenames, ...subdirectory) {
  const candidates = [
    path.join(root, 'models', ...subdirectory),
    ...(process.platform === 'darwin' ? [path.join(macPack, 'models', ...subdirectory)] : []),
    path.resolve(root, '../../../..', '词屿离线增强包', 'models', ...subdirectory)
  ];
  return candidates.find(directory => filenames.every(file => fs.existsSync(path.join(directory, file))));
}

const packHint = process.platform === 'darwin' ?
  '请运行官网的 macOS 离线增强包部署脚本，再重新打开词屿。' :
  '请将「词屿离线增强包」和词屿软件文件夹放在同一级目录，再重新打开词屿。';
module.exports = { findModelDirectory, packHint, pocketFiles };
