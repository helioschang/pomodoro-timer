# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a **桌面番茄时钟** (Desktop Pomodoro Timer) built with Electron. It provides a focused work timer with break management, task tracking, desktop notifications, and system tray support.

## Commands

```bash
npm start       # 启动应用 (electron .)
npm run dev     # 开发模式启动
npm install     # 安装依赖
```

## Project Structure

```
├── main.js           # Electron 主进程 - 窗口管理、系统托盘、通知 IPC
├── preload.js        # 预加载脚本 - 安全地暴露 API 给渲染进程
├── index.html        # 主界面 - 计时器、任务列表 UI
├── styles.css        # 样式 - 暗色主题、圆环进度动画
├── renderer.js       # 渲染进程逻辑 - 计时核心、状态管理、任务 CRUD
├── assets/           # 静态资源目录
└── package.json
```

## Architecture

- **主进程 (main.js)**: 创建无边框窗口、系统托盘菜单、处理渲染进程的通知请求
- **渲染进程 (renderer.js)**: 纯前端计时器逻辑，包含专注/短休息/长休息三种模式循环。使用 Web Audio API 生成提示音，无需外部音频文件。任务列表通过 localStorage 持久化
- **状态管理**: 集中式 state 对象，通过 switchMode/startTimer/pauseTimer/reset 控制

## Configuration

在 `renderer.js` 的 `CONFIG` 对象中调整：
- `focus`: 专注时长（默认 25 分钟）
- `shortBreak`: 短休息时长（默认 5 分钟）
- `longBreak`: 长休息时长（默认 15 分钟）
- `longBreakInterval`: 长休息间隔（默认每 4 个番茄）
