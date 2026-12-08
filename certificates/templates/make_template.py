"""Builds the Smart Grow Infotech bulk-upload Excel template.

    python make_template.py bulk-upload-template.xlsx

The role list and work areas must match sgit-certificates/src/certificates/roles.ts
(a test in sgit-certificates checks this template against it).
Columns follow the college internship sheet: Batch No. | Roll No. | Name | Topic | Duration.
"""
import sys
from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.worksheet.datavalidation import DataValidation

out = sys.argv[1]
wb = Workbook()

HEAD = PatternFill("solid", fgColor="1690B8")   # SGIT teal
REQ = PatternFill("solid", fgColor="FFF4E5")    # light orange: required
WHITE = Font(bold=True, color="FFFFFF")
thin = Side(style="thin", color="DADDE3")
BORDER = Border(left=thin, right=thin, top=thin, bottom=thin)

# (title, ID code, area). Same as roles.ts.
ROLES = [
    ('AI Engineer Intern', 'AI', 'Artificial Intelligence'),
    ('Machine Learning Intern', 'ML', 'Machine Learning'),
    ('Python Developer Intern', 'PY', 'Python Development'),
    ('Cloud & DevOps Intern', 'CLD', 'Cloud and DevOps'),
    ('Data Analyst Intern', 'DA', 'Data Analytics'),
    ('Artificial Intelligence Intern', 'ART', 'Artificial Intelligence'),
    ('AI Solutions Intern', 'AIS', 'Artificial Intelligence'),
    ('AI Integration Intern', 'AII', 'Artificial Intelligence'),
    ('AI Algorithm Development Intern', 'AIAD', 'Artificial Intelligence'),
    ('AI Model Optimization Intern', 'AMO', 'Artificial Intelligence'),
    ('AI-Based Fraud Detection Intern', 'AFD', 'Artificial Intelligence'),
    ('Cloud-Based AI Application Intern', 'CAI', 'Artificial Intelligence'),
    ('Software Engineering (AI/ML) Intern', 'SEAI', 'Artificial Intelligence'),
    ('AI Prompt Engineering Intern', 'AIPE', 'Generative AI and Large Language Models'),
    ('Prompt Engineering Intern', 'PE', 'Generative AI and Large Language Models'),
    ('Language Model Development Intern', 'LMD', 'Generative AI and Large Language Models'),
    ('Large Language Model (LLM) Intern', 'LLM', 'Generative AI and Large Language Models'),
    ('Generative AI Intern', 'GAI', 'Generative AI and Large Language Models'),
    ('Generative AI / LLM Application Intern', 'GLA', 'Generative AI and Large Language Models'),
    ('Retrieval-Augmented Generation (RAG) Intern', 'RAG', 'Generative AI and Large Language Models'),
    ('AI Agent / Automation Intern', 'AGA', 'Generative AI and Large Language Models'),
    ('Agentic AI Development Intern', 'AAD', 'Generative AI and Large Language Models'),
    ('NLP Developer Intern', 'NLP', 'Natural Language and Speech Processing'),
    ('NLP Model Training Intern', 'NLPT', 'Natural Language and Speech Processing'),
    ('Sentiment Analysis Intern', 'SA', 'Natural Language and Speech Processing'),
    ('Speech and Voice AI Intern', 'SVA', 'Natural Language and Speech Processing'),
    ('Speech Processing Intern', 'SP', 'Natural Language and Speech Processing'),
    ('ML Pipeline Development Intern', 'MLPD', 'Machine Learning'),
    ('ML Framework Development Intern', 'MLFD', 'Machine Learning'),
    ('ML Software Developer Intern', 'MLSD', 'Machine Learning'),
    ('ML Solutions Intern', 'MLS', 'Machine Learning'),
    ('ML Testing Intern', 'MLT', 'Machine Learning'),
    ('ML Data Analyst Intern', 'MLDA', 'Machine Learning'),
    ('Python ML Development Intern', 'PYML', 'Machine Learning'),
    ('Reinforcement Learning Intern', 'RL', 'Machine Learning'),
    ('Deep Reinforcement Learning Intern', 'DRL', 'Machine Learning'),
    ('Deep Learning Intern', 'DL', 'Deep Learning and Computer Vision'),
    ('Deep Learning Model Training Intern', 'DLMT', 'Deep Learning and Computer Vision'),
    ('Deep Learning Engineer Intern', 'DLE', 'Deep Learning and Computer Vision'),
    ('LSTM Model Development Intern', 'LSTM', 'Deep Learning and Computer Vision'),
    ('CNN Model Development Intern', 'CNN', 'Deep Learning and Computer Vision'),
    ('Neural Network Testing Intern', 'NNT', 'Deep Learning and Computer Vision'),
    ('Image Classification Intern', 'IC', 'Deep Learning and Computer Vision'),
    ('Vision-Based AI Intern', 'VAI', 'Deep Learning and Computer Vision'),
    ('Computer Vision Intern', 'CVI', 'Deep Learning and Computer Vision'),
    ('Computer Vision (CV) Intern', 'CV', 'Deep Learning and Computer Vision'),
    ('Computer Vision Deep Learning Intern', 'CVDL', 'Deep Learning and Computer Vision'),
    ('Video Processing Intern', 'VP', 'Deep Learning and Computer Vision'),
    ('MLOps Engineer Intern', 'MLOP', 'Data Engineering and MLOps'),
    ('Data Engineering / MLOps Intern', 'DEML', 'Data Engineering and MLOps'),
    ('Data Pipeline Development Intern', 'DPD', 'Data Engineering and MLOps'),
    ('Data Integration Intern', 'DI', 'Data Engineering and MLOps'),
    ('Cloud Data Engineering Intern', 'CDE', 'Data Engineering and MLOps'),
    ('Big Data Analytics Intern', 'BDA', 'Data Engineering and MLOps'),
    ('Data Processing Intern', 'DP', 'Data Engineering and MLOps'),
    ('AI Data Processing Intern', 'AIDP', 'Data Engineering and MLOps'),
    ('Python Data Analytics Intern', 'PDA', 'Data Analytics'),
    ('SQL Data Analyst Intern', 'SQL', 'Data Analytics'),
    ('Data Quality Analyst Intern', 'DQA', 'Data Analytics'),
    ('Predictive Data Analytics Intern', 'PRDA', 'Data Analytics'),
    ('Data Science Intern', 'DS', 'Data Analytics'),
    ('Data Science / Analytics Intern', 'DSA', 'Data Analytics'),
    ('Power BI Developer Intern', 'PBI', 'Data Analytics'),
    ('Python Web Development Intern', 'PWD', 'Python Development'),
    ('Python Framework Development Intern', 'PFD', 'Python Development'),
    ('Python Testing Intern', 'PT', 'Python Development'),
    ('Python Technical Development Intern', 'PTD', 'Python Development'),
    ('Python Application Developer Intern', 'PAD', 'Python Development'),
    ('Python Database Development Intern', 'PDD', 'Python Development'),
    ('Python Scripting Intern', 'PS', 'Python Development'),
    ('Python Full Stack Developer Intern', 'PFS', 'Python Development'),
    ('MERN Stack Developer Intern', 'MERN', 'Web and Full Stack Development'),
    ('Full Stack Developer Intern', 'FSD', 'Web and Full Stack Development'),
    ('Web Technologies Intern', 'WT', 'Web and Full Stack Development'),
    ('Software Engineering Intern', 'SE', 'Software Engineering'),
    ('Software Developer Intern', 'SD', 'Software Engineering'),
    ('Software Product Development Intern', 'SPD', 'Software Engineering'),
    ('Technical Project Development Intern', 'TPD', 'Software Engineering'),
    ('Web Application Testing Intern', 'WAT', 'Software Engineering'),
    ('Java Application Development Intern', 'JAD', 'Software Engineering'),
    ('Database Development Intern', 'DBD', 'Software Engineering'),
    ('Cybersecurity Intern', 'CS', 'Cybersecurity'),
    ('Application Security Intern', 'AS', 'Cybersecurity'),
    ('Network Security Intern', 'NS', 'Cybersecurity'),
    ('Ethical Hacking Intern', 'EH', 'Cybersecurity'),
    ('Secure Software Development Intern', 'SSD', 'Cybersecurity'),
    ('Web Security Development Intern', 'WSD', 'Cybersecurity'),
    ('AI-Based Cybersecurity Intern', 'AICS', 'Cybersecurity'),
    ('Blockchain Development Intern', 'BCD', 'Blockchain'),
    ('Blockchain Security Intern', 'BCS', 'Blockchain'),
    ('Internet of Things (IoT) Intern', 'IOT', 'Internet of Things'),
    ('Kubernetes Intern', 'KUB', 'Cloud and DevOps'),
    ('Cloud Solutions Intern', 'CSOL', 'Cloud and DevOps'),
    ('Cloud Computing Intern', 'CC', 'Cloud and DevOps'),
    ('Cloud Engineer Intern', 'CE', 'Cloud and DevOps'),
    ('Cloud Application Development Intern', 'CAD', 'Cloud and DevOps'),
]
# (area, work areas printed on the certificate). Same as roles.ts.
FAMILIES = [
    ('Artificial Intelligence', [
        'Prompt engineering and LLM application development',
        'Python scripting, automation and API integration',
        'Retrieval-augmented generation (RAG) fundamentals',
        'Testing and evaluation of AI model outputs',
        'Data collection, cleaning and preprocessing',
        'Version control and collaborative delivery practices',
    ]),
    ('Generative AI and Large Language Models', [
        'Prompt design and evaluation for large language models',
        'Building LLM-powered applications with Python and APIs',
        'Retrieval-augmented generation (RAG) and vector search',
        'AI agents, tool use and workflow automation',
        'Testing and quality checks of model outputs',
        'Documentation and collaborative delivery practices',
    ]),
    ('Natural Language and Speech Processing', [
        'Text preprocessing, tokenisation and feature extraction',
        'Text classification and sentiment analysis',
        'Speech and audio processing fundamentals',
        'Training and fine-tuning language models',
        'Model evaluation metrics and error analysis',
        'Python NLP libraries and reproducible notebooks',
    ]),
    ('Machine Learning', [
        'Exploratory data analysis and feature engineering',
        'Model training, tuning and cross-validation',
        'Supervised and unsupervised learning techniques',
        'Model evaluation metrics and error analysis',
        'Working with scikit-learn and Jupyter notebooks',
        'Documenting experiments and reproducible workflows',
    ]),
    ('Deep Learning and Computer Vision', [
        'Neural network fundamentals with TensorFlow and PyTorch',
        'Convolutional and recurrent models (CNN, LSTM)',
        'Image classification and object detection',
        'Image and video preprocessing and augmentation',
        'Model training, tuning and performance evaluation',
        'Documenting experiments and reproducible workflows',
    ]),
    ('Data Engineering and MLOps', [
        'Building data pipelines and ETL workflows',
        'Integrating data from multiple sources',
        'Working with SQL and big data tools',
        'Model deployment, versioning and monitoring',
        'Workflow automation and scheduling',
        'Data quality checks and documentation',
    ]),
    ('Data Analytics', [
        'Data cleaning and preparation',
        'SQL querying and data extraction',
        'Exploratory analysis with Python and pandas',
        'Dashboards and data visualisation',
        'Spreadsheet modelling and analysis',
        'Presenting findings in clear reports',
    ]),
    ('Python Development', [
        'Core Python programming and object-oriented design',
        'Building REST APIs with Python web frameworks',
        'Working with relational databases and SQL',
        'Scripting and task automation',
        'Unit testing and debugging',
        'Git workflows and code review practices',
    ]),
    ('Web and Full Stack Development', [
        'Front-end development with HTML, CSS and JavaScript',
        'Building responsive user interfaces with React',
        'Back-end APIs with Node.js, Express or Python',
        'Database design and integration (SQL and NoSQL)',
        'Testing, debugging and deploying web applications',
        'Git workflows and code review practices',
    ]),
    ('Software Engineering', [
        'Requirements analysis and software design',
        'Object-oriented programming and clean code practices',
        'Manual and automated application testing',
        'Database design and SQL development',
        'Debugging, documentation and code reviews',
        'Agile delivery and version control with Git',
    ]),
    ('Cybersecurity', [
        'Security fundamentals and threat modelling',
        'Vulnerability assessment of web applications',
        'Network security concepts and monitoring',
        'Ethical hacking tools in lab environments',
        'Secure coding practices (OWASP Top 10)',
        'Security reporting and documentation',
    ]),
    ('Blockchain', [
        'Blockchain fundamentals and distributed ledgers',
        'Smart contract development and testing',
        'Cryptography basics: hashing, keys and signatures',
        'Security review of smart contracts',
        'Building and testing decentralised applications',
        'Documentation and collaborative delivery practices',
    ]),
    ('Internet of Things', [
        'IoT architecture, sensors and devices',
        'Microcontroller programming (Arduino, Raspberry Pi)',
        'Communication protocols such as MQTT and HTTP',
        'Collecting and visualising sensor data',
        'Cloud integration for connected devices',
        'Testing, documentation and project demonstration',
    ]),
    ('Cloud and DevOps', [
        'Cloud computing fundamentals and core services',
        'Linux administration and shell scripting',
        'Containerisation with Docker and Kubernetes',
        'CI/CD pipeline concepts and setup',
        'Monitoring and logging fundamentals',
        'Cloud security and access management basics',
    ]),
]
MODES = ["On-site", "Hybrid", "Remote"]
DOCS = ["Certificate", "Offer letter", "Both"]
TITLES = ["Mr.", "Ms."]

# ---------- Interns sheet ----------
ws = wb.active
ws.title = "Interns"
cols = [
    ("S.No", 6, False, "Row number. Optional."),
    ("Batch No.", 10, False, "Optional, e.g. A1. Rows of one batch may leave Role and Duration blank after the first row: they are copied from the batch."),
    ("Roll No.", 14, False, "Optional. Printed on the certificate and offer letter."),
    ("Full name *", 28, True, "Exactly as it should be printed. Capitals are kept as typed; the check suggests proper capitals."),
    ("Email", 28, False, "Not printed. Used for Send mail."),
    ("Role / Topic *", 34, True, "Pick from the list (Lists sheet). Blank = the role you pick for the whole file."),
    ("Duration *", 24, True, "3 or 6 (months, with Start date), or exact dates: 20-05-2025 to 30-06-2025. Blank = the duration you pick for the whole file."),
    ("Start date", 13, False, "Excel date, e.g. 01-06-2026. Needed with 3 or 6. The end date is the day before the same date N months later."),
    ("Documents", 13, False, "Certificate, Offer letter or Both. Blank = what you pick for the whole file."),
    ("Title", 8, False, "Offer letter only: Mr., Ms. or blank."),
    ("City", 16, False, "Offer letter only. Printed under the name. Optional."),
    ("Work mode", 12, False, "Offer letter only: On-site, Hybrid or Remote. Blank = On-site."),
    ("Areas of work", 40, False, "Certificate only. Separate items with ; (semicolon). Blank = the role's work areas (Work areas sheet)."),
    ("Letter date", 13, False, "Offer letter only. Blank = today."),
]
for i, (name, width, required, note) in enumerate(cols, start=1):
    c = ws.cell(row=1, column=i, value=name)
    c.font = WHITE
    c.fill = HEAD
    c.alignment = Alignment(wrap_text=True, vertical="center")
    c.border = BORDER
    ws.column_dimensions[c.column_letter].width = width
ws.row_dimensions[1].height = 34
ws.freeze_panes = "D2"

ROWS = 1000
for r in range(2, ROWS + 2):
    ws.cell(row=r, column=1, value=r - 1)
    for i, (_, _, required, _) in enumerate(cols, start=1):
        cell = ws.cell(row=r, column=i)
        cell.border = BORDER
        if required:
            cell.fill = REQ
    ws.cell(row=r, column=8).number_format = "DD-MM-YYYY"
    ws.cell(row=r, column=14).number_format = "DD-MM-YYYY"

last = ROWS + 1
# Column hints show as input tips when a cell is selected (cell comments are
# avoided: the reader, exceljs, cannot open files with openpyxl comments).
LETTER = {name: ws.cell(row=1, column=i).column_letter for i, (name, *_rest) in enumerate(cols, start=1)}
NOTES = {name: note for name, _w, _r, note in cols}
RULES = {
    "Role / Topic *": dict(type="list", formula1=f"=Lists!$A$2:$A${len(ROLES) + 1}", errorTitle="Role", error="Pick a role from the list (Lists sheet)."),
    "Start date": dict(type="date", operator="greaterThan", formula1="DATE(2021,1,1)", errorTitle="Date", error="Enter a real date from 2021 on, e.g. 01-06-2026."),
    "Letter date": dict(type="date", operator="greaterThan", formula1="DATE(2021,1,1)", errorTitle="Date", error="Enter a real date from 2021 on, e.g. 01-06-2026."),
    "Documents": dict(type="list", formula1=f'"{",".join(DOCS)}"'),
    "Title": dict(type="list", formula1=f'"{",".join(TITLES)}"'),
    "Work mode": dict(type="list", formula1=f'"{",".join(MODES)}"'),
}
for name, letter in LETTER.items():
    if name == "S.No":
        continue
    rule = RULES.get(name, {})
    dv = DataValidation(allow_blank=True, showErrorMessage=bool(rule), showInputMessage=True, promptTitle=name.rstrip(" *")[:32], prompt=NOTES[name][:255], **rule)
    ws.add_data_validation(dv)
    dv.add(f"{letter}2:{letter}{last}")

# ---------- Lists sheet ----------
ls = wb.create_sheet("Lists")
for col, title in ((1, "Role"), (2, "ID code"), (3, "Area"), (5, "Work mode"), (6, "Documents")):
    c = ls.cell(row=1, column=col, value=title)
    c.font = WHITE
    c.fill = HEAD
for i, (title, code, area) in enumerate(ROLES, start=2):
    ls.cell(row=i, column=1, value=title)
    ls.cell(row=i, column=2, value=code)
    ls.cell(row=i, column=3, value=area)
for i, m in enumerate(MODES, start=2):
    ls.cell(row=i, column=5, value=m)
for i, d in enumerate(DOCS, start=2):
    ls.cell(row=i, column=6, value=d)
ls.column_dimensions["A"].width = 44
ls.column_dimensions["B"].width = 9
ls.column_dimensions["C"].width = 40
ls.column_dimensions["E"].width = 12
ls.column_dimensions["F"].width = 13
ls.freeze_panes = "A2"

# ---------- Work areas sheet ----------
wa = wb.create_sheet("Work areas")
for col, title in ((1, "Area"), (2, "Work areas printed on the certificate (6 per area)")):
    c = wa.cell(row=1, column=col, value=title)
    c.font = WHITE
    c.fill = HEAD
r = 2
for area, items in FAMILIES:
    wa.cell(row=r, column=1, value=area).font = Font(bold=True)
    for item in items:
        wa.cell(row=r, column=2, value=item)
        r += 1
    r += 1
wa.column_dimensions["A"].width = 40
wa.column_dimensions["B"].width = 60

# ---------- Instructions sheet ----------
ins = wb.create_sheet("Instructions", 0)
ins.column_dimensions["A"].width = 120
lines = [
    ("Smart Grow Infotech - bulk upload: how to fill this sheet", True),
    ("", False),
    ("1. One row per intern on the 'Interns' sheet. Columns marked * are needed (or picked once for the whole file when you upload).", False),
    ("2. Pick Role / Topic from the drop-down (the full list is on the 'Lists' sheet). Do not type new role names.", False),
    ("3. Duration: 3 or 6 with a Start date (the end date is calculated), or exact dates like 20-05-2025 to 30-06-2025 (up to 6 months).", False),
    ("4. Batches: give a Batch No. and the Role and Duration on the batch's first row; the other rows of the batch may leave them blank.", False),
    ("5. A certificate is only created after the internship has ended. Offer letters can have future joining dates.", False),
    ("6. Do not rename or delete the header row. Leave unused rows empty. Save as .xlsx.", False),
    ("7. Every row is checked first. You see a table with OK / problem for each row and nothing is created until you say yes.", False),
    ("", False),
    ("Example rows (do not copy into the Interns sheet):", True),
    ("Batch A1 | Roll 22K91A0001 | Ananya Rao | Python Developer Intern | 3 | 01-06-2026 | Certificate", False),
    ("Batch A2 | Roll 22K91A0002 | Ravi Kumar | NLP Developer Intern | 20-05-2025 to 30-06-2025 | (blank) | Certificate", False),
    ("", False),
    ("Output: one PDF per document, in a new folder output\\<date-time>\\certificates, with issued-log.xlsx next to it.", True),
    ("  Certificate:   <Name>-<Role>-<CertificateID>.pdf        e.g. Ananya-Rao-Python-Developer-Intern-SGIT-2026-PY-7KQ4M9.pdf", False),
    ("  Offer letter:  <Name>-Offer-Letter-<OfferLetterID>.pdf  e.g. Ananya-Rao-Offer-Letter-SGIT-OL-2026-7KQ4M9.pdf", False),
    ("", False),
    ("College sheets laid out as Batch No. | Roll No. | Student Name | Topic | Duration can also be uploaded as they are, on any number of sheets.", False),
    ("Privacy: this file contains personal data. Keep it private and do not upload it to public sites.", False),
]
for i, (text, bold) in enumerate(lines, start=1):
    c = ins.cell(row=i, column=1, value=text)
    c.alignment = Alignment(wrap_text=True)
    if bold:
        c.font = Font(bold=True, size=12 if i == 1 else 11)

wb.active = 1
wb.save(out)
print("saved", out)
