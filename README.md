
在线运行地址：
https://lcx3134074533-gif.github.io/LiquidLevel-PID-Control-Simulator/

# 液位过程 PID 控制仿真系统

## 项目简介

本项目是过程控制课程大作业，设计了一个储水罐液位控制仿真系统。系统以单容水箱为被控对象，通过 PID 控制器调节进水泵流量，使液位逐渐达到设定值，并在出水阀扰动后恢复稳定。

## 项目特点

本项目选取液位控制对象，而不是温度控制对象。液位过程具有明显的蓄积特性，适合用于说明过程控制系统中的对象建模、闭环调节、扰动抑制和控制性能评价。

## 主要功能

- 液位设定值输入
- PID 参数设置
- 储水罐对象参数设置
- 出水阀扰动模拟
- 液位响应曲线绘制
- 进水流量与出水流量曲线绘制
- 超调量、稳态误差、调节时间、IAE、ISE 指标计算
- 三种参数预设：平稳调节、综合调节、快速调节
- CSV 仿真数据导出

## 运行方法

直接打开：

```text
index.html
```

如果部署到 GitHub Pages，则在线地址格式为：

```text
https://你的用户名.github.io/仓库名/
```

## 被控对象模型

单容水箱液位模型采用物料平衡关系：

```math
A\\frac{dh(t)}{dt}=q_{in}(t)-q_{out}(t)
```

其中：

```math
q_{out}(t)=C\\sqrt{h(t)}+d(t)
```

离散仿真形式为：

```math
h(k+1)=h(k)+\\frac{q_{in}(k)-q_{out}(k)}{A}\\Delta t
```

## PID 控制算法

```math
u(k)=K_p e(k)+K_i\\sum e(k)\\Delta t+K_d\\frac{e(k)-e(k-1)}{\\Delta t}
```

其中：

```math
e(k)=h_r(k)-h(k)
```

控制器输出用于表示进水泵流量，并通过上下限约束模拟执行器饱和。

## 文件说明

```text
LiquidLevel-PID-Control-Simulator/
├── index.html
├── style.css
├── app.js
└── README.md
```

## 课程设计说明

该系统可以观察不同 PID 参数对液位上升速度、超调量、稳态误差和抗扰动能力的影响。通过修改出水阀扰动参数，可以分析闭环控制系统在外界负载变化下的恢复能力。
