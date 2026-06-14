/**
 * data/jobRoles.js
 * --------------------------------------------------------
 * This is the "knowledge base" for our RAG-lite system.
 *
 * In a real RAG (Retrieval-Augmented Generation) pipeline you would:
 *   1. Take a bunch of documents (job descriptions, in our case)
 *   2. Convert each one into a vector (an "embedding")
 *   3. Store those vectors in a vector database (Pinecone, Chroma, FAISS...)
 *   4. When a new query comes in (the resume text), embed it too
 *   5. Compare the query vector to every stored vector
 *   6. Return the closest matches ("retrieval")
 *
 * Here we keep it small and local: a plain JS array acts as our
 * "vector database" (services/jobMatcher.js turns this into vectors
 * in memory). Once you're comfortable with this, swapping the array
 * for a real vector DB is a small change in jobMatcher.js only -
 * the rest of the app doesn't need to know the difference.
 */

module.exports = [
  {
    title: "Frontend Developer",
    description:
      "Builds user interfaces using HTML, CSS, JavaScript and frameworks like React or Vue. " +
      "Focuses on responsive design, accessibility, component architecture, state management, " +
      "performance optimization, and working closely with designers to implement UI/UX.",
    keywords: ["react", "javascript", "html", "css", "vue", "frontend", "ui", "ux", "typescript", "responsive design"]
  },
  {
    title: "Backend Developer",
    description:
      "Designs and builds server-side applications, REST and GraphQL APIs, databases and " +
      "authentication systems using Node.js, Express, Python, Java or Go. Concerned with " +
      "scalability, security, data modeling and integration with third-party services.",
    keywords: ["node.js", "express", "api", "rest", "database", "sql", "backend", "server", "authentication", "python", "java"]
  },
  {
    title: "Full Stack Developer",
    description:
      "Works across both frontend and backend: builds UI components, designs APIs, manages " +
      "databases, and deploys complete applications end to end using technologies like " +
      "React, Node.js, Express and SQL/NoSQL databases.",
    keywords: ["full stack", "react", "node.js", "express", "mongodb", "sql", "javascript", "api", "frontend", "backend"]
  },
  {
    title: "AI / Machine Learning Engineer",
    description:
      "Builds and integrates machine learning models and LLM-based applications. Works with " +
      "the OpenAI API or open-source models, embeddings, vector databases, RAG pipelines, " +
      "prompt engineering, fine-tuning, and deploying AI features into products.",
    keywords: ["machine learning", "openai", "llm", "embeddings", "rag", "python", "tensorflow", "pytorch", "vector database", "prompt engineering", "ai"]
  },
  {
    title: "Data Analyst",
    description:
      "Collects, cleans and analyzes data to support business decisions. Uses SQL, Excel, " +
      "Python or R, and builds dashboards with tools like Tableau or Power BI. Strong focus " +
      "on statistics, reporting and communicating insights to stakeholders.",
    keywords: ["sql", "excel", "tableau", "power bi", "python", "data analysis", "statistics", "reporting", "dashboards"]
  },
  {
    title: "Data Scientist",
    description:
      "Applies statistics, machine learning and programming (Python/R) to extract insights " +
      "and build predictive models from large datasets. Experience with pandas, scikit-learn, " +
      "data visualization, A/B testing and experiment design.",
    keywords: ["python", "pandas", "scikit-learn", "machine learning", "statistics", "data science", "modeling", "r", "a/b testing"]
  },
  {
    title: "DevOps Engineer",
    description:
      "Manages CI/CD pipelines, cloud infrastructure (AWS, Azure, GCP), containerization with " +
      "Docker and Kubernetes, infrastructure as code, monitoring and automation to keep " +
      "systems reliable, scalable and secure.",
    keywords: ["aws", "docker", "kubernetes", "ci/cd", "devops", "terraform", "cloud", "azure", "gcp", "automation"]
  },
  {
    title: "Product Manager",
    description:
      "Defines product strategy and roadmap, gathers requirements from users and " +
      "stakeholders, writes specs, prioritizes features and works with engineering and " +
      "design teams to ship products. Strong communication and analytical skills.",
    keywords: ["product management", "roadmap", "stakeholders", "agile", "scrum", "requirements", "strategy", "prioritization"]
  },
  {
    title: "UI/UX Designer",
    description:
      "Designs user interfaces and experiences using tools like Figma, conducts user " +
      "research, builds wireframes and prototypes, and creates design systems with a " +
      "focus on usability and visual design.",
    keywords: ["figma", "ui design", "ux research", "wireframes", "prototyping", "design systems", "usability"]
  },
  {
    title: "QA / Test Engineer",
    description:
      "Designs and executes manual and automated test plans, writes test cases, finds and " +
      "tracks bugs, and builds automated test suites using tools like Selenium, Cypress or " +
      "Jest to ensure software quality.",
    keywords: ["qa", "testing", "selenium", "cypress", "jest", "automation testing", "test cases", "quality assurance"]
  },
  {
    title: "Project Manager",
    description:
      "Plans, executes and closes projects on time and within budget. Coordinates teams, " +
      "manages timelines and risks, runs meetings and reports progress to stakeholders, " +
      "often using Agile/Scrum or Waterfall methodologies.",
    keywords: ["project management", "agile", "scrum", "timeline", "budget", "stakeholders", "risk management", "pmp"]
  },
  {
    title: "Cybersecurity Analyst",
    description:
      "Monitors systems for security threats, performs vulnerability assessments and " +
      "penetration testing, responds to incidents, and implements security best practices " +
      "and compliance frameworks to protect company data.",
    keywords: ["cybersecurity", "security", "penetration testing", "vulnerability", "compliance", "incident response", "network security"]
  }
];
