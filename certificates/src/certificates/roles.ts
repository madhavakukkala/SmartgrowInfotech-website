/**
 * Internship roles, their ID codes and draft work areas.
 *
 * - The five roles of the earlier system, plus every "Topic" used in the
 *   college internship sheet (STUDENTS INTERNSHIPS NBA 2026).
 * - Each role belongs to a family. The family gives the draft work areas
 *   printed on the certificate; edit them per person when needed.
 * - The code goes into the certificate ID: SGIT-<YYYY>-<CODE>-<6 chars>.
 */

export interface RoleFamily {
  key: string;
  /** Area of work, e.g. "Cybersecurity". */
  area: string;
  areas: string[];
}

export interface CertificateRole {
  title: string;
  /** 2–4 capital letters, unique. */
  code: string;
  family: string;
}

export const roleFamilies: RoleFamily[] = [
  {
    key: "ai",
    area: "Artificial Intelligence",
    areas: [
      "Prompt engineering and LLM application development",
      "Python scripting, automation and API integration",
      "Retrieval-augmented generation (RAG) fundamentals",
      "Testing and evaluation of AI model outputs",
      "Data collection, cleaning and preprocessing",
      "Version control and collaborative delivery practices",
    ],
  },
  {
    key: "genai",
    area: "Generative AI and Large Language Models",
    areas: [
      "Prompt design and evaluation for large language models",
      "Building LLM-powered applications with Python and APIs",
      "Retrieval-augmented generation (RAG) and vector search",
      "AI agents, tool use and workflow automation",
      "Testing and quality checks of model outputs",
      "Documentation and collaborative delivery practices",
    ],
  },
  {
    key: "nlp",
    area: "Natural Language and Speech Processing",
    areas: [
      "Text preprocessing, tokenisation and feature extraction",
      "Text classification and sentiment analysis",
      "Speech and audio processing fundamentals",
      "Training and fine-tuning language models",
      "Model evaluation metrics and error analysis",
      "Python NLP libraries and reproducible notebooks",
    ],
  },
  {
    key: "ml",
    area: "Machine Learning",
    areas: [
      "Exploratory data analysis and feature engineering",
      "Model training, tuning and cross-validation",
      "Supervised and unsupervised learning techniques",
      "Model evaluation metrics and error analysis",
      "Working with scikit-learn and Jupyter notebooks",
      "Documenting experiments and reproducible workflows",
    ],
  },
  {
    key: "dl",
    area: "Deep Learning and Computer Vision",
    areas: [
      "Neural network fundamentals with TensorFlow and PyTorch",
      "Convolutional and recurrent models (CNN, LSTM)",
      "Image classification and object detection",
      "Image and video preprocessing and augmentation",
      "Model training, tuning and performance evaluation",
      "Documenting experiments and reproducible workflows",
    ],
  },
  {
    key: "dataeng",
    area: "Data Engineering and MLOps",
    areas: [
      "Building data pipelines and ETL workflows",
      "Integrating data from multiple sources",
      "Working with SQL and big data tools",
      "Model deployment, versioning and monitoring",
      "Workflow automation and scheduling",
      "Data quality checks and documentation",
    ],
  },
  {
    key: "data",
    area: "Data Analytics",
    areas: [
      "Data cleaning and preparation",
      "SQL querying and data extraction",
      "Exploratory analysis with Python and pandas",
      "Dashboards and data visualisation",
      "Spreadsheet modelling and analysis",
      "Presenting findings in clear reports",
    ],
  },
  {
    key: "python",
    area: "Python Development",
    areas: [
      "Core Python programming and object-oriented design",
      "Building REST APIs with Python web frameworks",
      "Working with relational databases and SQL",
      "Scripting and task automation",
      "Unit testing and debugging",
      "Git workflows and code review practices",
    ],
  },
  {
    key: "web",
    area: "Web and Full Stack Development",
    areas: [
      "Front-end development with HTML, CSS and JavaScript",
      "Building responsive user interfaces with React",
      "Back-end APIs with Node.js, Express or Python",
      "Database design and integration (SQL and NoSQL)",
      "Testing, debugging and deploying web applications",
      "Git workflows and code review practices",
    ],
  },
  {
    key: "software",
    area: "Software Engineering",
    areas: [
      "Requirements analysis and software design",
      "Object-oriented programming and clean code practices",
      "Manual and automated application testing",
      "Database design and SQL development",
      "Debugging, documentation and code reviews",
      "Agile delivery and version control with Git",
    ],
  },
  {
    key: "security",
    area: "Cybersecurity",
    areas: [
      "Security fundamentals and threat modelling",
      "Vulnerability assessment of web applications",
      "Network security concepts and monitoring",
      "Ethical hacking tools in lab environments",
      "Secure coding practices (OWASP Top 10)",
      "Security reporting and documentation",
    ],
  },
  {
    key: "blockchain",
    area: "Blockchain",
    areas: [
      "Blockchain fundamentals and distributed ledgers",
      "Smart contract development and testing",
      "Cryptography basics: hashing, keys and signatures",
      "Security review of smart contracts",
      "Building and testing decentralised applications",
      "Documentation and collaborative delivery practices",
    ],
  },
  {
    key: "iot",
    area: "Internet of Things",
    areas: [
      "IoT architecture, sensors and devices",
      "Microcontroller programming (Arduino, Raspberry Pi)",
      "Communication protocols such as MQTT and HTTP",
      "Collecting and visualising sensor data",
      "Cloud integration for connected devices",
      "Testing, documentation and project demonstration",
    ],
  },
  {
    key: "cloud",
    area: "Cloud and DevOps",
    areas: [
      "Cloud computing fundamentals and core services",
      "Linux administration and shell scripting",
      "Containerisation with Docker and Kubernetes",
      "CI/CD pipeline concepts and setup",
      "Monitoring and logging fundamentals",
      "Cloud security and access management basics",
    ],
  },
];

const R = (title: string, code: string, family: string): CertificateRole => ({ title, code, family });

export const certificateRoles: CertificateRole[] = [
  // The five roles of the earlier system
  R("AI Engineer Intern", "AI", "ai"),
  R("Machine Learning Intern", "ML", "ml"),
  R("Python Developer Intern", "PY", "python"),
  R("Cloud & DevOps Intern", "CLD", "cloud"),
  R("Data Analyst Intern", "DA", "data"),

  // Artificial Intelligence
  R("Artificial Intelligence Intern", "ART", "ai"),
  R("AI Solutions Intern", "AIS", "ai"),
  R("AI Integration Intern", "AII", "ai"),
  R("AI Algorithm Development Intern", "AIAD", "ai"),
  R("AI Model Optimization Intern", "AMO", "ai"),
  R("AI-Based Fraud Detection Intern", "AFD", "ai"),
  R("Cloud-Based AI Application Intern", "CAI", "ai"),
  R("Software Engineering (AI/ML) Intern", "SEAI", "ai"),

  // Generative AI and LLMs
  R("AI Prompt Engineering Intern", "AIPE", "genai"),
  R("Prompt Engineering Intern", "PE", "genai"),
  R("Language Model Development Intern", "LMD", "genai"),
  R("Large Language Model (LLM) Intern", "LLM", "genai"),
  R("Generative AI Intern", "GAI", "genai"),
  R("Generative AI / LLM Application Intern", "GLA", "genai"),
  R("Retrieval-Augmented Generation (RAG) Intern", "RAG", "genai"),
  R("AI Agent / Automation Intern", "AGA", "genai"),
  R("Agentic AI Development Intern", "AAD", "genai"),

  // NLP and speech
  R("NLP Developer Intern", "NLP", "nlp"),
  R("NLP Model Training Intern", "NLPT", "nlp"),
  R("Sentiment Analysis Intern", "SA", "nlp"),
  R("Speech and Voice AI Intern", "SVA", "nlp"),
  R("Speech Processing Intern", "SP", "nlp"),

  // Machine learning
  R("ML Pipeline Development Intern", "MLPD", "ml"),
  R("ML Framework Development Intern", "MLFD", "ml"),
  R("ML Software Developer Intern", "MLSD", "ml"),
  R("ML Solutions Intern", "MLS", "ml"),
  R("ML Testing Intern", "MLT", "ml"),
  R("ML Data Analyst Intern", "MLDA", "ml"),
  R("Python ML Development Intern", "PYML", "ml"),
  R("Reinforcement Learning Intern", "RL", "ml"),
  R("Deep Reinforcement Learning Intern", "DRL", "ml"),

  // Deep learning and computer vision
  R("Deep Learning Intern", "DL", "dl"),
  R("Deep Learning Model Training Intern", "DLMT", "dl"),
  R("Deep Learning Engineer Intern", "DLE", "dl"),
  R("LSTM Model Development Intern", "LSTM", "dl"),
  R("CNN Model Development Intern", "CNN", "dl"),
  R("Neural Network Testing Intern", "NNT", "dl"),
  R("Image Classification Intern", "IC", "dl"),
  R("Vision-Based AI Intern", "VAI", "dl"),
  R("Computer Vision Intern", "CVI", "dl"),
  R("Computer Vision (CV) Intern", "CV", "dl"),
  R("Computer Vision Deep Learning Intern", "CVDL", "dl"),
  R("Video Processing Intern", "VP", "dl"),

  // Data engineering and MLOps
  R("MLOps Engineer Intern", "MLOP", "dataeng"),
  R("Data Engineering / MLOps Intern", "DEML", "dataeng"),
  R("Data Pipeline Development Intern", "DPD", "dataeng"),
  R("Data Integration Intern", "DI", "dataeng"),
  R("Cloud Data Engineering Intern", "CDE", "dataeng"),
  R("Big Data Analytics Intern", "BDA", "dataeng"),
  R("Data Processing Intern", "DP", "dataeng"),
  R("AI Data Processing Intern", "AIDP", "dataeng"),

  // Data analytics and data science
  R("Python Data Analytics Intern", "PDA", "data"),
  R("SQL Data Analyst Intern", "SQL", "data"),
  R("Data Quality Analyst Intern", "DQA", "data"),
  R("Predictive Data Analytics Intern", "PRDA", "data"),
  R("Data Science Intern", "DS", "data"),
  R("Data Science / Analytics Intern", "DSA", "data"),
  R("Power BI Developer Intern", "PBI", "data"),

  // Python development
  R("Python Web Development Intern", "PWD", "python"),
  R("Python Framework Development Intern", "PFD", "python"),
  R("Python Testing Intern", "PT", "python"),
  R("Python Technical Development Intern", "PTD", "python"),
  R("Python Application Developer Intern", "PAD", "python"),
  R("Python Database Development Intern", "PDD", "python"),
  R("Python Scripting Intern", "PS", "python"),
  R("Python Full Stack Developer Intern", "PFS", "python"),

  // Web and full stack
  R("MERN Stack Developer Intern", "MERN", "web"),
  R("Full Stack Developer Intern", "FSD", "web"),
  R("Web Technologies Intern", "WT", "web"),

  // Software engineering and testing
  R("Software Engineering Intern", "SE", "software"),
  R("Software Developer Intern", "SD", "software"),
  R("Software Product Development Intern", "SPD", "software"),
  R("Technical Project Development Intern", "TPD", "software"),
  R("Web Application Testing Intern", "WAT", "software"),
  R("Java Application Development Intern", "JAD", "software"),
  R("Database Development Intern", "DBD", "software"),

  // Cybersecurity
  R("Cybersecurity Intern", "CS", "security"),
  R("Application Security Intern", "AS", "security"),
  R("Network Security Intern", "NS", "security"),
  R("Ethical Hacking Intern", "EH", "security"),
  R("Secure Software Development Intern", "SSD", "security"),
  R("Web Security Development Intern", "WSD", "security"),
  R("AI-Based Cybersecurity Intern", "AICS", "security"),

  // Blockchain and IoT
  R("Blockchain Development Intern", "BCD", "blockchain"),
  R("Blockchain Security Intern", "BCS", "blockchain"),
  R("Internet of Things (IoT) Intern", "IOT", "iot"),

  // Cloud and DevOps
  R("Kubernetes Intern", "KUB", "cloud"),
  R("Cloud Solutions Intern", "CSOL", "cloud"),
  R("Cloud Computing Intern", "CC", "cloud"),
  R("Cloud Engineer Intern", "CE", "cloud"),
  R("Cloud Application Development Intern", "CAD", "cloud"),
];

/** Lower-case, single spaces, no trailing full stop: how titles are compared. */
export function roleKey(title: string): string {
  return title.trim().replace(/\s+/g, " ").replace(/\.+$/, "").trim().toLowerCase();
}

const byKey = new Map(certificateRoles.map((r) => [roleKey(r.title), r]));
const families = new Map(roleFamilies.map((f) => [f.key, f]));

/** Finds a role by title, ignoring case, extra spaces and a trailing full stop. */
export function findRole(title: string): CertificateRole | undefined {
  return byKey.get(roleKey(title));
}

export function roleCode(title: string): string {
  return findRole(title)?.code ?? "INT";
}

export function roleFamily(title: string): RoleFamily | undefined {
  const role = findRole(title);
  return role ? families.get(role.family) : undefined;
}

export function draftAreas(title: string): string[] {
  return [...(roleFamily(title)?.areas ?? [])];
}

export function roleArea(title: string): string {
  return roleFamily(title)?.area ?? "";
}
