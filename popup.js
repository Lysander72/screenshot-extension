document.addEventListener('DOMContentLoaded', function() {
  const startBtn = document.getElementById('startBtn');
  const cancelBtn = document.getElementById('cancelBtn');
  const ocrBtn = document.getElementById('ocrBtn');
  
  // 开始截图
  startBtn.addEventListener('click', function() {
    // 获取当前活动标签页
    chrome.tabs.query({ active: true, currentWindow: true }, function(tabs) {
      // 发送消息给内容脚本开始截图
      chrome.tabs.sendMessage(tabs[0].id, { action: "startScreenshot" }, function(response) {
        if (response && response.status === "started") {
          // 关闭弹出窗口
          window.close();
        }
      });
    });
  });
  
  // 取消截图
  cancelBtn.addEventListener('click', function() {
    // 获取当前活动标签页
    chrome.tabs.query({ active: true, currentWindow: true }, function(tabs) {
      // 发送消息给内容脚本取消截图
      chrome.tabs.sendMessage(tabs[0].id, { action: "cancelScreenshot" }, function(response) {
        if (response && response.status === "cancelled") {
          // 关闭弹出窗口
          window.close();
        }
      });
    });
  });

  // 识别文字（开始带 OCR 的截图）
  ocrBtn.addEventListener('click', function() {
    chrome.tabs.query({ active: true, currentWindow: true }, function(tabs) {
      chrome.tabs.sendMessage(tabs[0].id, { action: "startScreenshotOcr" }, function(response) {
        if (response && response.status === "started") {
          window.close();
        }
      });
    });
  });
});