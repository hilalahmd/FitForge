const fs = require('fs');
const path = require('path');

// 1. Fix GroupSessionPage.jsx
const groupSessionPath = path.resolve('frontend/src/features/client/pages/GroupSessionPage.jsx');
let groupContent = fs.readFileSync(groupSessionPath, 'utf8');

// Replace background colors and orange/blue spinners
groupContent = groupContent
  .replace(/min-h-screen/g, 'min-h-dvh')
  .replace(/h-screen/g, 'h-dvh')
  .replace(/bg-\[#050810\]/g, 'bg-[#0B0B0C]')
  .replace(/bg-\[#0F172A\]/g, 'bg-[#141517]')
  .replace(/text-\[#F97316\]/g, 'text-white')
  .replace(/text-\[#2563EB\]/g, 'text-white')
  .replace(/bg-blue-600 border-blue-500 text-white hover:bg-blue-700/g, 'bg-white/10 border-white/20 text-white hover:bg-white/20')
  .replace(/bg-green-600 hover:bg-green-700 text-white/g, 'bg-white hover:bg-white/90 text-ink-950')
  .replace(/bg-red-600 hover:bg-red-700 text-white/g, 'bg-[#B42318] hover:bg-[#912015] text-white');

fs.writeFileSync(groupSessionPath, groupContent, 'utf8');
console.log('GroupSessionPage updated!');

// 2. Fix VideoSessionPage.jsx
const videoSessionPath = path.resolve('frontend/src/features/client/pages/VideoSessionPage.jsx');
let videoContent = fs.readFileSync(videoSessionPath, 'utf8');

videoContent = videoContent
  .replace(/h-screen/g, 'h-dvh')
  .replace(/min-h-screen/g, 'min-h-dvh')
  .replace(/bg-\[#050810\]/g, 'bg-[#0B0B0C]')
  .replace(/bg-\[#0F172A\]/g, 'bg-[#141517]')
  .replace(/bg-\[#1E293B\]/g, 'bg-[#1E2024]')
  .replace(/#F97316/g, '#FFFFFF')
  .replace(/#EA580C/g, '#E4E6E8')
  .replace(/bg-\[#FFFFFF\] hover:bg-\[#E4E6E8\] text-white/g, 'bg-white hover:bg-white/90 text-[#0B0B0C]')
  .replace(/from-\[#FFFFFF\]\/30 to-\[#FFFFFF\]\/10 border-2 border-\[#FFFFFF\]\/50/g, 'from-white/20 to-white/5 border-2 border-white/40')
  .replace(/text-\[#FFFFFF\]/g, 'text-white')
  .replace(/bg-\[#FFFFFF\]\/20 border border-\[#FFFFFF\]\/30/g, 'bg-white/10 border border-white/20')
  .replace(/bg-\[#FFFFFF\]\/6/g, 'bg-white/5')
  .replace(/border-\[#FFFFFF\]\/30/g, 'border-white/30')
  .replace(/border-\[#FFFFFF\]\/15/g, 'border-white/15');

fs.writeFileSync(videoSessionPath, videoContent, 'utf8');
console.log('VideoSessionPage updated!');
