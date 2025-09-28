// 内容脚本 - 在页面中注入截图功能
let isSelecting = false;
let isOcrMode = false;
let startX, startY, endX, endY;
let selectionDiv = null;

// 初始化选择区域
function initSelection() {
  selectionDiv = document.createElement('div');
  selectionDiv.id = 'screenshot-selection';
  selectionDiv.style.position = 'fixed';
  selectionDiv.style.zIndex = '9999';
  selectionDiv.style.backgroundColor = 'rgba(0, 90, 255, 0.2)';
  selectionDiv.style.border = '2px solid #005aff';
  selectionDiv.style.pointerEvents = 'none';
  selectionDiv.style.display = 'none';
  document.body.appendChild(selectionDiv);
  
  // 添加提示信息
  const hintDiv = document.createElement('div');
  hintDiv.id = 'screenshot-hint';
  hintDiv.style.position = 'fixed';
  hintDiv.style.top = '10px';
  hintDiv.style.left = '50%';
  hintDiv.style.transform = 'translateX(-50%)';
  hintDiv.style.backgroundColor = 'rgba(0, 0, 0, 0.7)';
  hintDiv.style.color = 'white';
  hintDiv.style.padding = '10px 20px';
  hintDiv.style.borderRadius = '5px';
  hintDiv.style.zIndex = '10000';
  hintDiv.style.fontFamily = 'Arial, sans-serif';
  hintDiv.textContent = '拖动鼠标选择截图区域，释放鼠标完成截图';
  document.body.appendChild(hintDiv);
  
  // 3秒后隐藏提示
  setTimeout(() => {
    hintDiv.style.display = 'none';
  }, 3000);
}

// 开始选择
function startSelection(e) {
  isSelecting = true;
  startX = e.clientX;
  startY = e.clientY;
  
  selectionDiv.style.left = startX + 'px';
  selectionDiv.style.top = startY + 'px';
  selectionDiv.style.width = '0px';
  selectionDiv.style.height = '0px';
  selectionDiv.style.display = 'block';
  
  document.addEventListener('mousemove', updateSelection);
  document.addEventListener('mouseup', endSelection);
  
  // 阻止事件传播
  e.stopPropagation();
  e.preventDefault();
}

// 更新选择区域
function updateSelection(e) {
  if (!isSelecting) return;
  
  endX = e.clientX;
  endY = e.clientY;
  
  const left = Math.min(startX, endX);
  const top = Math.min(startY, endY);
  const width = Math.abs(endX - startX);
  const height = Math.abs(endY - startY);
  
  selectionDiv.style.left = left + 'px';
  selectionDiv.style.top = top + 'px';
  selectionDiv.style.width = width + 'px';
  selectionDiv.style.height = height + 'px';
  
  e.stopPropagation();
  e.preventDefault();
}

// 结束选择
function endSelection(e) {
  if (!isSelecting) return;
  
  isSelecting = false;
  document.removeEventListener('mousemove', updateSelection);
  document.removeEventListener('mouseup', endSelection);
  
  const hintDiv = document.getElementById('screenshot-hint');
  if (hintDiv) hintDiv.style.display = 'none';
  
  const left = Math.min(startX, endX);
  const top = Math.min(startY, endY);
  const width = Math.abs(endX - startX);
  const height = Math.abs(endY - startY);
  
  // 发送消息给后台脚本进行截图
  chrome.runtime.sendMessage({
    action: "captureVisibleTab"
  }, (response) => {
    if (response && response.dataUrl) {
      // 裁剪图片
      cropImage(response.dataUrl, left, top, width, height);
    } else {
      const errMsg = response && response.error ? response.error : '未返回 dataUrl';
      console.error('[content] captureVisibleTab 失败:', errMsg);
      cleanup();
    }
  });
  
  e.stopPropagation();
  e.preventDefault();
}

// 裁剪图片
function cropImage(dataUrl, left, top, width, height) {
  const img = new Image();
  img.onload = function() {
    // 计算缩放（考虑设备像素比 / 页面缩放）
    const scaleX = img.naturalWidth / window.innerWidth;
    const scaleY = img.naturalHeight / window.innerHeight;

    const srcX = Math.round(left * scaleX);
    const srcY = Math.round(top * scaleY);
    const srcW = Math.round(width * scaleX);
    const srcH = Math.round(height * scaleY);

    const canvas = document.createElement('canvas');
    canvas.width = srcW;
    canvas.height = srcH;
    const ctx = canvas.getContext('2d');

    // 注意：captureVisibleTab 返回的是可视区域截图，坐标应基于视口，不需要加滚动偏移
    ctx.drawImage(
      img,
      srcX,
      srcY,
      srcW,
      srcH,
      0,
      0,
      srcW,
      srcH
    );

    const croppedDataUrl = canvas.toDataURL('image/png');

    if (isOcrMode) {
      // OCR 模式：发送到后台进行识别
      chrome.runtime.sendMessage({
        action: "ocrImage",
        dataUrl: croppedDataUrl
      }, (resp) => {
        if (resp && resp.text) {
          showOcrDialog(resp.text);
        } else if (resp && resp.error) {
          showOcrDialog(`识别失败：${resp.error}`);
        } else {
          showOcrDialog('识别失败：未知错误');
        }
        cleanup();
      });
    } else {
      // 普通模式：下载图片
      chrome.runtime.sendMessage({
        action: "downloadImage",
        dataUrl: croppedDataUrl,
        filename: `screenshot-${new Date().getTime()}.png`
      });
      cleanup();
    }
  };
  img.src = dataUrl;
}

// 清理函数
function cleanup() {
  if (selectionDiv) {
    selectionDiv.parentNode.removeChild(selectionDiv);
    selectionDiv = null;
  }
  
  const hintDiv = document.getElementById('screenshot-hint');
  if (hintDiv) {
    hintDiv.parentNode.removeChild(hintDiv);
  }
  
  document.removeEventListener('mousedown', startSelection);
  document.removeEventListener('keydown', handleKeyDown);
}

// 键盘事件处理
function handleKeyDown(e) {
  if (e.key === 'Escape') {
    cleanup();
  }
}

// 接收来自popup的消息
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "startScreenshot") {
    // 初始化选择
    initSelection();
    
    // 添加事件监听
    document.addEventListener('mousedown', startSelection);
    document.addEventListener('keydown', handleKeyDown);
    
    // 防止页面滚动
    document.body.style.overflow = 'hidden';
    
    isOcrMode = false;
    sendResponse({ status: "started" });
  }
  
  if (request.action === "startScreenshotOcr") {
    // 初始化选择
    initSelection();
    // 添加事件监听
    document.addEventListener('mousedown', startSelection);
    document.addEventListener('keydown', handleKeyDown);
    // 防止页面滚动
    document.body.style.overflow = 'hidden';
    isOcrMode = true;
    sendResponse({ status: "started" });
  }

  if (request.action === "cancelScreenshot") {
    cleanup();
    document.body.style.overflow = '';
    sendResponse({ status: "cancelled" });
  }
});

// 展示 OCR 识别结果弹框
function showOcrDialog(text) {
  const overlay = document.createElement('div');
  overlay.style.position = 'fixed';
  overlay.style.left = '0';
  overlay.style.top = '0';
  overlay.style.right = '0';
  overlay.style.bottom = '0';
  overlay.style.backgroundColor = 'rgba(0,0,0,0.3)';
  overlay.style.zIndex = '10001';

  const dialog = document.createElement('div');
  dialog.style.position = 'fixed';
  dialog.style.left = '50%';
  dialog.style.top = '50%';
  dialog.style.transform = 'translate(-50%, -50%)';
  dialog.style.backgroundColor = '#fff';
  dialog.style.padding = '16px';
  dialog.style.width = '400px';
  dialog.style.maxWidth = '80%';
  dialog.style.maxHeight = '60%';
  dialog.style.overflow = 'auto';
  dialog.style.boxShadow = '0 4px 20px rgba(0,0,0,0.3)';
  dialog.style.borderRadius = '8px';
  dialog.style.fontFamily = 'Arial, sans-serif';

  const title = document.createElement('div');
  title.textContent = '识别结果';
  title.style.fontSize = '16px';
  title.style.fontWeight = 'bold';
  title.style.marginBottom = '8px';

  const pre = document.createElement('pre');
  pre.textContent = text;
  pre.style.whiteSpace = 'pre-wrap';
  pre.style.wordBreak = 'break-word';
  pre.style.fontSize = '14px';
  pre.style.lineHeight = '1.5';

  const btnRow = document.createElement('div');
  btnRow.style.marginTop = '12px';
  btnRow.style.display = 'flex';
  btnRow.style.gap = '8px';
  btnRow.style.justifyContent = 'flex-end';

  const copyBtn = document.createElement('button');
  copyBtn.textContent = '复制';
  copyBtn.style.padding = '6px 10px';
  copyBtn.style.cursor = 'pointer';
  copyBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(text);
      copyBtn.textContent = '已复制';
      setTimeout(() => (copyBtn.textContent = '复制'), 1500);
    } catch (err) {}
  });

  const closeBtn = document.createElement('button');
  closeBtn.textContent = '关闭';
  closeBtn.style.padding = '6px 10px';
  closeBtn.style.cursor = 'pointer';
  closeBtn.addEventListener('click', () => {
    document.body.removeChild(overlay);
    document.body.style.overflow = '';
  });

  const translateBtn = document.createElement('button');
  translateBtn.textContent = '翻译';
  translateBtn.style.padding = '6px 10px';
  translateBtn.style.cursor = 'pointer';
  translateBtn.addEventListener('click', async () => {
      translateBtn.textContent = '翻译中...';
      chrome.runtime.sendMessage({
          action: "translate",
          text: text
      }, (resp) => {
        if (resp && resp.text) {
            pre.textContent = resp.text;
            translateBtn.textContent = '翻译';
        } else {
            pre.textContent = resp && resp.error ? `翻译失败：${resp.error}` : '翻译失败';
            translateBtn.textContent = '翻译失败';
            setTimeout(() => (translateBtn.textContent = '翻译'), 1500);
        }
      });
  });


  btnRow.appendChild(translateBtn);
  btnRow.appendChild(copyBtn);
  btnRow.appendChild(closeBtn);
  dialog.appendChild(title);
  dialog.appendChild(pre);
  dialog.appendChild(btnRow);
  overlay.appendChild(dialog);
  document.body.appendChild(overlay);
}