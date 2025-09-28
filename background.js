// 后台脚本 - 处理截图逻辑
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  const API_BASE_URL = 'http://192.168.10.199';

  if (request.action === "captureVisibleTab") {
    try {
      const windowId = (sender && sender.tab && sender.tab.windowId) || undefined;
      chrome.tabs.captureVisibleTab(windowId, { format: "png" }, (dataUrl) => {
        if (chrome.runtime.lastError) {
          console.error("[background] captureVisibleTab 错误:", chrome.runtime.lastError.message);
          sendResponse({ error: chrome.runtime.lastError.message, dataUrl: null });
          return;
        }
        if (!dataUrl) {
          console.warn("[background] captureVisibleTab 返回空 dataUrl");
          sendResponse({ error: "captureVisibleTab 返回空图像", dataUrl: null });
          return;
        }
        sendResponse({ dataUrl: dataUrl });
      });
      return true; // 保持消息通道开放以便异步响应
    } catch (err) {
      console.error("[background] captureVisibleTab 同步异常:", err);
      sendResponse({ error: String(err), dataUrl: null });
      return false;
    }
  }
  
  if (request.action === "downloadImage") {
    chrome.downloads.download({
      url: request.dataUrl,
      filename: request.filename || `screenshot-${new Date().getTime()}.png`
    });
  }

  if (request.action === "ocrImage") {

    console.log("[background] ocrImage 请求收到");
    try {
      // 正确提取 base64 数据
      const dataUrl = request.dataUrl || '';
      console.log("[background] 原始 dataUrl 长度:", dataUrl.length);
      
      if (!dataUrl.includes(',')) {
        throw new Error('无效的 dataURL 格式');
      }
      
      const base64 = dataUrl.split(',')[1];
      console.log("[background] 提取的 base64 长度:", base64.length);
      
      const payload = {
        file: base64,
        fileType: 1
      };

      console.log("[background] ocrImage 开始 fetch JSON");

      fetch(API_BASE_URL + ':8888/chatocr-visual', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      })
        .then(resp => {
          console.log("[background] ocrImage fetch 返回状态:", resp.status);
          if (!resp.ok) {
            return resp.text().then(text => {
              console.error("[background] 服务器错误响应:", text);
              throw new Error(`HTTP ${resp.status}: ${text}`);
            });
          }
          return resp.json();
        })
        .then(json => {
          console.log("[background] ocrImage 解析结果", json);
          const results = (json && json.result && json.result.layoutParsingResults) || [];
          // 提取每个 prunedResult.rec_texts 并拼接
          const texts = Array.isArray(results)
            ? results
                .map(r => r && r.prunedResult && r.prunedResult.overall_ocr_res && Array.isArray(r.prunedResult.overall_ocr_res.rec_texts)
                  ? r.prunedResult.overall_ocr_res.rec_texts.join('\n')
                  : '')
                .filter(Boolean)
            : [];
          const mergedText = texts.join('\n\n');
          console.log("[background] 最终识别文本长度:", mergedText.length);
          sendResponse({ text: mergedText });
        });
      return true; // 保证异步
    } catch (err) {
      console.error("[background] ocrImage 同步异常", err);
      sendResponse({ error: err && err.message ? err.message : String(err) });
      return false;
    }
  }

  if (request.action === "translate") {
    try {                   
      fetch(API_BASE_URL+':8848/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'gpt-oss:20b',
          prompt: `请将以下内容翻译为中文：${request.text.replace(/\n/g, ' ')}`,
          stream: false
        })
      })
      .then(response => response.json())
      .then(json => {
        // 只取 response 字段
        sendResponse({ text: json.response });
      })
      .catch(err => {
        sendResponse({ error: err && err.message ? err.message : String(err) });
      });
      return true; // 保证异步
    } catch (err) {
      sendResponse({ error: err && err.message ? err.message : String(err) });
      return false;
    }
  }
});

// 安装时的初始化
chrome.runtime.onInstalled.addListener(() => {
  console.log("截图插件已安装");
});