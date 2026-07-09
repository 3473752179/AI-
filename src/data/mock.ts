import type {
  ChapterContent,
  KnowledgeDocument,
  MistakeItem,
  OutlineNode,
  ProgressRecord,
  QuizAttempt,
  QuizQuestion,
  TestReport,
  UserProfile,
} from "@/types";

export const seedUser: UserProfile = {
  id: "user-demo",
  username: "student",
  displayName: "课程实验同学",
  password: "123456",
};

export const seedDocuments: KnowledgeDocument[] = [
  {
    id: "doc-1",
    fileName: "人工智能导论-第1章.md",
    fileType: "Markdown",
    uploadedAt: "2026-07-08 10:20",
    chunkCount: 12,
    indexStatus: "indexed",
    summary: "包含人工智能定义、发展历程与典型应用场景。",
  },
  {
    id: "doc-2",
    fileName: "机器学习基础.pdf",
    fileType: "PDF",
    uploadedAt: "2026-07-08 10:46",
    chunkCount: 16,
    indexStatus: "indexed",
    summary: "围绕监督学习、模型训练、评估指标和过拟合展开。",
  },
  {
    id: "doc-3",
    fileName: "神经网络与深度学习.docx",
    fileType: "DOCX",
    uploadedAt: "2026-07-08 11:12",
    chunkCount: 18,
    indexStatus: "indexed",
    summary: "介绍感知机、反向传播、卷积网络和训练流程。",
  },
];

export const seedOutline: OutlineNode[] = [
  {
    id: "chapter-1",
    title: "第 1 章 人工智能概述",
    level: "chapter",
    summary: "了解人工智能的定义、发展背景与典型应用。",
    description: "了解人工智能的定义、发展背景与典型应用。",
  },
  {
    id: "section-1-1",
    title: "1.1 人工智能的定义与目标",
    level: "section",
    parentId: "chapter-1",
    summary: "掌握人工智能的核心概念与研究目标。",
    description: "掌握人工智能的核心概念与研究目标。",
  },
  {
    id: "section-1-2",
    title: "1.2 人工智能发展历程",
    level: "section",
    parentId: "chapter-1",
    summary: "梳理主要发展阶段与关键事件。",
    description: "梳理主要发展阶段与关键事件。",
  },
  {
    id: "chapter-2",
    title: "第 2 章 机器学习基础",
    level: "chapter",
    summary: "掌握监督学习、数据集划分与评估方法。",
    description: "掌握监督学习、数据集划分与评估方法。",
  },
  {
    id: "section-2-1",
    title: "2.1 监督学习流程",
    level: "section",
    parentId: "chapter-2",
    summary: "理解样本、标签、训练与预测的基本过程。",
    description: "理解样本、标签、训练与预测的基本过程。",
  },
  {
    id: "section-2-2",
    title: "2.2 过拟合与泛化",
    level: "section",
    parentId: "chapter-2",
    summary: "分析模型复杂度、数据量和泛化能力的关系。",
    description: "分析模型复杂度、数据量和泛化能力的关系。",
  },
  {
    id: "chapter-3",
    title: "第 3 章 神经网络与深度学习",
    level: "chapter",
    summary: "理解多层网络结构与反向传播训练机制。",
    description: "理解多层网络结构与反向传播训练机制。",
  },
  {
    id: "section-3-1",
    title: "3.1 感知机与多层网络",
    level: "section",
    parentId: "chapter-3",
    summary: "学习神经元模型和多层结构设计。",
    description: "学习神经元模型和多层结构设计。",
  },
  {
    id: "section-3-2",
    title: "3.2 反向传播算法",
    level: "section",
    parentId: "chapter-3",
    summary: "掌握误差传播与参数更新过程。",
    description: "掌握误差传播与参数更新过程。",
  },
];

export const seedChapterContent: ChapterContent[] = [
  {
    chapterId: "chapter-1",
    title: "第 1 章 人工智能概述",
    summary: "本章介绍人工智能的研究目标、发展阶段与典型应用，是后续机器学习与深度学习内容的基础。",
    highlights: ["理解人工智能与传统程序的差异", "掌握图灵测试、弱 AI 与强 AI 概念", "熟悉医疗、教育、交通等典型应用"],
    pages: [
      {
        heading: "核心概念",
        content: "人工智能是让机器表现出类似人类智能行为的技术集合，包括感知、推理、学习与决策等能力。",
      },
      {
        heading: "发展阶段",
        content: "从符号主义、专家系统到机器学习与大模型，人工智能经历了多次高潮与低谷，每一次跃迁都与算力、数据和算法的成熟度相关。",
      },
      {
        heading: "应用价值",
        content: "在教育场景中，人工智能能够完成资料分析、学习路径推荐、自动测评与个性化反馈，从而提升学习效率。",
      },
    ],
  },
  {
    chapterId: "chapter-2",
    title: "第 2 章 机器学习基础",
    summary: "本章围绕机器学习的训练流程、评价指标和泛化问题展开，是理解自动出题与学习效果评价的关键章节。",
    highlights: ["明确训练集、验证集、测试集的作用", "理解准确率、召回率等指标", "掌握过拟合的产生原因和解决方法"],
    pages: [
      {
        heading: "监督学习流程",
        content: "监督学习通过带标签样本训练模型，使其具备对新输入做出预测的能力，典型任务包括分类和回归。",
      },
      {
        heading: "模型评估",
        content: "模型性能不仅取决于训练集准确率，还需关注在未见样本上的泛化表现，因此需要独立测试集或交叉验证。",
      },
      {
        heading: "过拟合与泛化",
        content: "当模型过于复杂或训练数据不足时，可能在训练集表现优秀而在测试集中表现较差，可通过正则化、数据增强等方式缓解。",
      },
    ],
  },
  {
    chapterId: "chapter-3",
    title: "第 3 章 神经网络与深度学习",
    summary: "本章聚焦于神经网络结构与反向传播算法，帮助学生理解深度模型如何学习复杂特征表示。",
    highlights: ["掌握神经元与激活函数", "理解多层网络的表达能力", "了解梯度下降与反向传播"],
    pages: [
      {
        heading: "感知机结构",
        content: "感知机通过对输入进行加权求和再经过激活函数输出结果，是神经网络的基础单元。",
      },
      {
        heading: "多层网络",
        content: "引入隐藏层后，神经网络可以学习更复杂的非线性映射，从而适应图像、语音和文本等高维任务。",
      },
      {
        heading: "反向传播",
        content: "反向传播通过链式法则计算各层参数的梯度，并结合优化器逐步更新参数，最终降低整体误差。",
      },
    ],
  },
];

export const seedProgress: ProgressRecord[] = [
  { chapterId: "chapter-1", title: "第 1 章 人工智能概述", status: "completed", updatedAt: "2026-07-08 09:40" },
  { chapterId: "chapter-2", title: "第 2 章 机器学习基础", status: "in_progress", updatedAt: "2026-07-08 11:05" },
  { chapterId: "chapter-3", title: "第 3 章 神经网络与深度学习", status: "not_started", updatedAt: "2026-07-08 11:08" },
];

export const seedQuestions: QuizQuestion[] = [
  {
    id: "q-1",
    chapterId: "chapter-1",
    difficulty: "easy",
    type: "single_choice",
    stem: "下列哪一项最能体现人工智能在教育中的核心价值？",
    options: ["只负责存储课件", "实现个性化学习支持", "替代所有教师", "仅用于美化界面"],
    answer: "实现个性化学习支持",
    explanation: "人工智能在教育中强调根据学习者特征提供推荐、反馈与辅助决策。",
  },
  {
    id: "q-2",
    chapterId: "chapter-1",
    difficulty: "medium",
    type: "true_false",
    stem: "图灵测试主要用于衡量机器是否具有类似人类的智能表现。",
    options: ["正确", "错误"],
    answer: "正确",
    explanation: "图灵测试通过对话表现评估机器是否具有人类智能特征。",
  },
  {
    id: "q-3",
    chapterId: "chapter-2",
    difficulty: "easy",
    type: "single_choice",
    stem: "监督学习中，训练样本通常包含什么信息？",
    options: ["输入数据和标签", "只有输入数据", "只有预测结果", "随机文本片段"],
    answer: "输入数据和标签",
    explanation: "监督学习依赖带标签样本完成模型训练。",
  },
  {
    id: "q-4",
    chapterId: "chapter-2",
    difficulty: "hard",
    type: "single_choice",
    stem: "为缓解过拟合，下列做法中最合适的是哪一项？",
    options: ["增加模型复杂度", "减少训练数据", "引入正则化", "只看训练集准确率"],
    answer: "引入正则化",
    explanation: "正则化能限制模型复杂度，提升泛化性能。",
  },
  {
    id: "q-5",
    chapterId: "chapter-3",
    difficulty: "medium",
    type: "single_choice",
    stem: "反向传播算法的主要作用是什么？",
    options: ["生成训练数据", "计算梯度并更新参数", "替换激活函数", "压缩图片大小"],
    answer: "计算梯度并更新参数",
    explanation: "反向传播通过链式法则计算误差梯度，用于优化参数。",
  },
  {
    id: "q-6",
    chapterId: "chapter-3",
    difficulty: "easy",
    type: "true_false",
    stem: "多层神经网络通常比单层感知机拥有更强的非线性表达能力。",
    options: ["正确", "错误"],
    answer: "正确",
    explanation: "隐藏层的引入提升了网络建模复杂模式的能力。",
  },
];

export const seedAttempts: QuizAttempt[] = [
  {
    id: "attempt-1",
    chapterId: "chapter-1",
    title: "第 1 章 人工智能概述",
    score: 80,
    total: 100,
    elapsedSeconds: 286,
    createdAt: "2026-07-08 10:52",
    wrongQuestionIds: ["q-1"],
  },
  {
    id: "attempt-2",
    chapterId: "chapter-2",
    title: "第 2 章 机器学习基础",
    score: 60,
    total: 100,
    elapsedSeconds: 301,
    createdAt: "2026-07-08 11:32",
    wrongQuestionIds: ["q-4"],
  },
];

export const seedMistakes: MistakeItem[] = [
  {
    questionId: "q-1",
    chapterId: "chapter-1",
    chapterTitle: "第 1 章 人工智能概述",
    difficulty: "easy",
    wrongCount: 1,
    correctCount: 0,
    latestAccuracy: 0,
  },
  {
    questionId: "q-4",
    chapterId: "chapter-2",
    chapterTitle: "第 2 章 机器学习基础",
    difficulty: "hard",
    wrongCount: 2,
    correctCount: 1,
    latestAccuracy: 33,
  },
];

export const seedReports: TestReport[] = [
  {
    id: "report-1",
    title: "单元测试结果",
    type: "unit",
    passRate: "10/10",
    updatedAt: "2026-07-08 12:10",
    description: "覆盖文档解析、评分计算、学习进度更新、语音指令解析等核心逻辑。",
  },
  {
    id: "report-2",
    title: "系统测试结果",
    type: "system",
    passRate: "8/9",
    updatedAt: "2026-07-08 12:24",
    description: "已验证上传、大纲生成、测验流程、人脸登录兜底、语音控制等关键场景。",
  },
  {
    id: "report-3",
    title: "测试总结",
    type: "summary",
    passRate: "88%",
    updatedAt: "2026-07-08 12:30",
    description: "当前原型满足课程作业核心功能验收，但离线环境下的人脸识别稳定性仍需继续优化。",
  },
];
