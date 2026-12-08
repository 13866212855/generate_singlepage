FROM node:20-bookworm

WORKDIR /app

# 复制依赖声明文件
COPY package*.json ./

# 安装依赖
RUN npm install

# 复制所有项目源文件
COPY . .

# 编译 Next.js
RUN npm run build

# 设置生产环境环境变量
ENV NODE_ENV=production
ENV PORT=3000
ENV AGNES_API_BASE_URL=https://apihub.agnes-ai.com/v1
ENV AGNES_API_KEY=sk-vWM7RHG5n7bljBNi3GgHfygxqiKlUYrPWZLLSUByIGm4BiM9
ENV AGNES_TEXT_MODEL=Agnes-2.5-flash
ENV AGNES_IMAGE_MODEL=Agnes-Image-2.1-flash

# 暴露端口
EXPOSE 3000

# 启动命令
CMD ["npm", "run", "start"]
