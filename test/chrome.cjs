// Tìm Chrome trên máy. Đặt biến CHROME nếu cài chỗ khác.
const fs=require('fs'),path=require('path'),os=require('os');
const win=[process.env.ProgramFiles,process.env['ProgramFiles(x86)'],process.env.LOCALAPPDATA].filter(Boolean).flatMap(d=>[d+'/Google/Chrome/Application/chrome.exe',d+'/Microsoft/Edge/Application/msedge.exe']);
const list={win32:win,darwin:['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',path.join(os.homedir(),'Applications/Google Chrome.app/Contents/MacOS/Google Chrome')]}[process.platform]??['/usr/bin/google-chrome','/usr/bin/google-chrome-stable','/usr/bin/chromium','/usr/bin/chromium-browser'];
exports.path=process.env.CHROME||list.find(f=>fs.existsSync(f))||(()=>{throw Error('Không thấy Chrome. Đặt biến CHROME trỏ tới tệp chạy của Chrome.');})();
exports.args=[...(process.platform==='win32'?['--use-angle=d3d11']:[]),'--enable-gpu','--ignore-gpu-blocklist'];
