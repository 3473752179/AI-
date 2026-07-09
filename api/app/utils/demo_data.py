from __future__ import annotations

from api.app.schemas.models import KnowledgeDocument, OutlineNode, ProgressRecord, QuizQuestion


DEMO_DOCUMENTS = [
    KnowledgeDocument(
        id="doc-1",
        file_name="人工智能导论.md",
        file_type="md",
        content="人工智能研究如何让机器具备感知、学习、推理和决策能力。教育领域可用于学习路径推荐、自动测评和智能辅导。",
        chunk_count=3,
        index_status="indexed",
    ),
    KnowledgeDocument(
        id="doc-2",
        file_name="机器学习基础.pdf",
        file_type="pdf",
        content="监督学习依赖带标签样本训练模型，训练后需通过测试集评估泛化能力。过拟合可通过正则化等方式缓解。",
        chunk_count=3,
        index_status="indexed",
    ),
]


DEMO_OUTLINE = [
    OutlineNode(id="chapter-1", title="第 1 章 人工智能概述", level="chapter", summary="人工智能定义、发展和应用"),
    OutlineNode(
        id="section-1-1",
        title="1.1 人工智能的定义",
        level="section",
        parent_id="chapter-1",
        summary="理解人工智能的核心目标",
    ),
    OutlineNode(id="chapter-2", title="第 2 章 机器学习基础", level="chapter", summary="监督学习与泛化问题"),
    OutlineNode(
        id="section-2-1",
        title="2.1 监督学习流程",
        level="section",
        parent_id="chapter-2",
        summary="训练集、验证集和测试集",
    ),
]


DEMO_PROGRESS = [
    ProgressRecord(chapter_id="chapter-1", title="第 1 章 人工智能概述", status="completed"),
    ProgressRecord(chapter_id="chapter-2", title="第 2 章 机器学习基础", status="in_progress"),
]


DEMO_QUESTIONS = [
    QuizQuestion(
        id="q-1",
        chapter_id="chapter-1",
        difficulty="easy",
        type="single_choice",
        stem="人工智能在教育中的典型价值是什么？",
        options=["只存储文档", "个性化学习支持", "关闭课程平台", "只负责考勤"],
        answer="个性化学习支持",
        explanation="AI 可根据学习者特征提供推荐和反馈。",
    ),
    QuizQuestion(
        id="q-2",
        chapter_id="chapter-1",
        difficulty="medium",
        type="true_false",
        stem="图灵测试可以用于衡量机器是否具有人类式智能表现。",
        options=["正确", "错误"],
        answer="正确",
        explanation="图灵测试用于评估机器的对话与智能表现。",
    ),
    QuizQuestion(
        id="q-3",
        chapter_id="chapter-2",
        difficulty="easy",
        type="single_choice",
        stem="监督学习训练数据通常包含什么？",
        options=["输入和标签", "只有图片", "只有文本", "没有标签"],
        answer="输入和标签",
        explanation="监督学习依赖带标签数据训练。",
    ),
    QuizQuestion(
        id="q-4",
        chapter_id="chapter-2",
        difficulty="hard",
        type="single_choice",
        stem="缓解过拟合的合理方法是？",
        options=["增加模型复杂度", "只看训练集结果", "引入正则化", "删除测试集"],
        answer="引入正则化",
        explanation="正则化有助于提升模型泛化能力。",
    ),
    QuizQuestion(
        id="q-5",
        chapter_id="chapter-2",
        difficulty="medium",
        type="true_false",
        stem="测试集的主要作用是评估模型在未见样本上的表现。",
        options=["正确", "错误"],
        answer="正确",
        explanation="测试集用于评估泛化能力。",
    ),
]
