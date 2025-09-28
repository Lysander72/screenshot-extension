此插件最初目标是实现生肉漫画，无障碍观看。截图图片中的文字进行翻译。

# 依赖安装
环境工具
conda
git
## Paddlex安装
如果已经安装，可跳过此步
```
conda create -n paddle python=3.10
conda activate paddle
git clone https://gitee.com/paddlepaddle/PaddleX.git (github下载可能比较慢)
cd PaddleX 
pip install -e .
paddlex install[base]
paddlex install[serve]
```
启动服务
```
paddlex --serve --pipeline PP-ChatOCRv4-doc --port 8888
```

## ollama安装
如果已经安装，可跳过此步
配置启动参数
因为chrome插件对应用端口有限制，超过10000的会被限制，所以推荐增加环境变量
```
export OLLAMA_HOST=0.0.0.0:8848
export OLLAMA_ORIGINS=*
```
增加系统任务


# 插件配置
background.js
```
API_BASE_URL=服务器地址
```
manifest.json
```
host_permissions 中修改对应服务器地址
```

