/**
 * Seed opcional: categorias + catálogo de habilidades (com aliases para o motor
 * de match), algumas empresas/vagas de exemplo e um currículo de demonstração.
 * Rode com:  npx prisma db seed
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const CATALOG: { category: string; color: string; skills: [name: string, aliases?: string][] }[] = [
  {
    category: "Frontend",
    color: "sky",
    skills: [
      ["React", "reactjs, react.js"], ["Next.js", "nextjs, next"], ["Vue.js", "vue, vuejs"], ["Angular", "angularjs"],
      ["TypeScript", "ts"], ["JavaScript", "js, ecmascript, es6"], ["HTML", "html5"], ["CSS", "css3, sass, scss"],
      ["Tailwind CSS", "tailwind"], ["Redux", "redux toolkit, zustand"], ["React Native", "react-native"],
      ["Testes de Frontend", "jest, testing library, cypress, playwright, vitest"],
      // acrescentadas a partir das descrições de vagas reais
      ["jQuery", ""], ["Bootstrap", ""], ["shadcn/ui", "shadcn"], ["Design System", "design systems"],
      ["SPA", "single-page application, single page application"],
    ],
  },
  {
    category: "Backend",
    color: "indigo",
    skills: [
      ["Node.js", "node, nodejs"], ["NestJS", "nest"], ["Express", "expressjs"], ["Java", ""], ["Spring Boot", "spring"],
      ["Python", ""], ["Django", ""], ["FastAPI", ""], ["C#", ".net, dotnet, asp.net"], ["Go", "golang"],
      ["PHP", "laravel"], ["REST APIs", "rest, restful, api rest"], ["GraphQL", ""], ["Testes automatizados", "tdd, testes unitarios, unit tests, junit, pytest"],
      // acrescentadas a partir das descrições de vagas reais
      ["Laravel", ""], ["Symfony", ""], ["Zend", "laminas"], ["Slim Framework", ""], ["Yii", "yii2"],
      ["Fastify", ""], ["ASP.NET Core", "asp.net mvc, webforms, razor"], ["Blazor", ""], ["Entity Framework", "ef core, linq"],
      ["Web Services", "web service, soap"], ["Swagger / OpenAPI", "swagger, openapi"], ["Postman", ""],
      ["Autenticação / Autorização", "autenticacao, autorizacao, jwt, oauth"],
      ["PHPUnit", ""], ["Mocha", ""], ["Jest", ""],
    ],
  },
  {
    category: "Banco de Dados",
    color: "emerald",
    skills: [
      ["PostgreSQL", "postgres"], ["MySQL", "mariadb"], ["SQL Server", "mssql"], ["Oracle", "pl/sql"],
      ["MongoDB", "mongo"], ["Redis", ""], ["SQL", ""], ["Prisma", "prisma orm"], ["Elasticsearch", "elastic, opensearch"],
      // acrescentadas a partir das descrições de vagas reais
      ["NoSQL", ""], ["PL/SQL", "plsql"], ["T-SQL", "transact-sql, stored procedures, procedures, triggers"],
      ["Banco de dados relacional", "bancos de dados relacionais, banco relacional, relacional"],
    ],
  },
  {
    category: "DevOps / Cloud",
    color: "amber",
    skills: [
      ["AWS", "amazon web services, ec2, s3, lambda"], ["Azure", ""], ["GCP", "google cloud"], ["Docker", "containers"],
      ["Kubernetes", "k8s, eks, aks, gke"], ["CI/CD", "github actions, gitlab ci, jenkins, pipelines"],
      ["Terraform", "iac, infraestrutura como codigo"], ["Linux", ""], ["Observabilidade", "grafana, prometheus, datadog, new relic"],
      ["Git", "github, gitlab"],
      // acrescentadas a partir das descrições de vagas reais
      ["Azure DevOps", ""], ["Jenkins", ""], ["CircleCI / Travis CI", "circleci, travis ci"],
      ["ELK Stack", "elk, kibana, logstash"], ["Sentry", ""], ["Versionamento de código", "versionamento, controle de versao, pull requests"],
    ],
  },
  {
    category: "Arquitetura / Mensageria",
    color: "violet",
    skills: [
      ["Microsserviços", "microservices, microsservicos, microservicos"], ["Kafka", "apache kafka"], ["RabbitMQ", "rabbit"],
      ["SQS / SNS", "sqs, sns"], ["Clean Architecture", "arquitetura limpa, hexagonal, ddd, domain driven design"],
      ["Design Patterns", "padroes de projeto, solid"], ["Event-Driven", "event driven, orientada a eventos, eventos"],
      // acrescentadas a partir das descrições de vagas reais
      ["Arquitetura de Software", "arquitetura de sistemas, arquitetura de aplicacoes, sistemas distribuidos"],
      ["Integração de sistemas", "integracao de sistemas, integracoes, apis externas"],
    ],
  },
  {
    category: "Soft Skills / Idiomas",
    color: "rose",
    skills: [
      ["Inglês", "english"], ["Espanhol", "spanish"], ["Comunicação", "comunicacao, communication"],
      ["Metodologias Ágeis", "scrum, kanban, agile, agil"], ["Liderança técnica", "lideranca, mentoria, tech lead"],
      ["Trabalho em equipe", "teamwork, colaboracao"],
      // acrescentadas a partir das descrições de vagas reais
      ["Proatividade", "proativo"], ["Autonomia", ""],
      ["Resolução de problemas", "resolucao de problemas, raciocinio logico, capacidade analitica"],
      ["Adaptabilidade", ""], ["Vontade de aprender", "interesse em aprender"],
    ],
  },
  // categorias acrescentadas a partir das descrições de vagas reais
  {
    category: "Fundamentos / Qualidade",
    color: "teal",
    skills: [
      ["POO", "orientacao a objetos, programacao orientada a objetos, oop"],
      ["Lógica de programação", "logica de programacao, estruturas de dados"],
      ["Clean Code", "codigo limpo"], ["Code Review", "code reviews, revisao de codigo, revisoes de codigo"],
      ["Segurança de software", "owasp, seguranca de software, seguranca de apis"],
      ["Análise de requisitos", "analise de requisitos, levantamento de requisitos, requisitos funcionais"],
    ],
  },
  {
    category: "IA",
    color: "fuchsia",
    skills: [
      ["LLMs", "llm, large language models"], ["Agentes de IA", "agentes de ia, ai agents"], ["RAG", ""],
      ["Engenharia de prompt", "engenharia de prompts, prompt engineering"], ["LangChain", ""], ["Semantic Kernel", ""],
      ["Ferramentas de IA", "chatgpt, github copilot, copilot, desenvolvimento assistido por inteligencia artificial"],
    ],
  },
];

const RESUME_TEXT = `Maria Exemplo — Desenvolvedora Full Stack Pleno
São Paulo, SP · linkedin.com/in/maria-exemplo

RESUMO
Desenvolvedora full stack com 4 anos de experiência construindo aplicações web com React, Next.js,
TypeScript e Node.js. Experiência com APIs REST, PostgreSQL, Docker e metodologias ágeis (Scrum).

EXPERIÊNCIA
Desenvolvedora Full Stack Pleno — Fintech X (03/2023 – atual)
- Desenvolvi o novo portal do cliente em Next.js e TypeScript, reduzindo o tempo de carregamento em 40%.
- Criei APIs REST em Node.js com NestJS e PostgreSQL, com testes automatizados em Jest.
- Containerizei serviços com Docker e configurei pipelines de CI/CD com GitHub Actions.

Desenvolvedora Frontend Júnior — Agência Y (01/2021 – 02/2023)
- Desenvolvi interfaces em React, Redux e Tailwind CSS para e-commerces.
- Integração com APIs REST e GraphQL.

FORMAÇÃO
Bacharelado em Ciência da Computação — Universidade Z (2017 – 2020)

HABILIDADES
React, Next.js, TypeScript, JavaScript, Node.js, NestJS, PostgreSQL, Docker, Git, Jest, Tailwind CSS, Scrum

IDIOMAS
Inglês intermediário · Espanhol básico`;

async function main() {
  // Catálogo
  for (const [i, group] of CATALOG.entries()) {
    const category = await prisma.skillCategory.upsert({
      where: { name: group.category },
      update: {}, // só cria; nunca altera categorias existentes
      create: { name: group.category, color: group.color, sortOrder: i },
    });
    for (const [name, aliases = ""] of group.skills) {
      await prisma.skill.upsert({
        where: { name },
        update: {}, // só cria; nunca altera habilidades existentes (sinônimos editados na UI são preservados)
        create: { name, aliases, categoryId: category.id },
      });
    }
  }
  const skill = async (name: string) => (await prisma.skill.findUniqueOrThrow({ where: { name } })).id;

  // Exemplos (só se o banco estiver vazio de vagas)
  if ((await prisma.job.count()) === 0) {
    const acme = await prisma.company.create({
      data: { name: "Acme Pagamentos", linkedinUrl: "https://www.linkedin.com/company/example-acme", notes: "Fintech, cultura remote-first." },
    });
    const nimbus = await prisma.company.create({
      data: { name: "Nimbus Cloud", linkedinUrl: "https://www.linkedin.com/company/example-nimbus" },
    });
    const varejo = await prisma.company.create({ data: { name: "Varejo Digital S.A." } });

    const day = (n: number) => new Date(Date.now() - n * 86_400_000);

    await prisma.job.create({
      data: {
        title: "Desenvolvedor(a) Frontend Pleno",
        companyId: acme.id,
        status: "TECH_INTERVIEW",
        platform: "LinkedIn",
        url: "https://www.linkedin.com/jobs/view/0000000001",
        appliedAt: day(12),
        description: `Buscamos pessoa desenvolvedora Frontend Pleno para o time de Onboarding.
Requisitos:
- 3+ anos de experiência com React e TypeScript
- Experiência com Next.js e consumo de APIs REST
- Testes de frontend (Jest, Testing Library)
- Git e CI/CD
Diferenciais:
- GraphQL
- Experiência com design system e Tailwind CSS
- Inglês intermediário`,
        skills: {
          create: [
            { skillId: await skill("React"), required: true },
            { skillId: await skill("TypeScript"), required: true },
            { skillId: await skill("Next.js"), required: true },
            { skillId: await skill("REST APIs"), required: true },
            { skillId: await skill("Testes de Frontend"), required: true },
            { skillId: await skill("GraphQL"), required: false },
            { skillId: await skill("Tailwind CSS"), required: false },
          ],
        },
      },
    });

    await prisma.job.create({
      data: {
        title: "Engenheiro(a) de Software Backend Sênior",
        companyId: nimbus.id,
        status: "REJECTED",
        platform: "Gupy",
        appliedAt: day(30),
        feedback: null,
        description: `Senior Backend Engineer para plataforma de dados em larga escala.
Requisitos obrigatórios:
- 6+ anos de experiência com desenvolvimento backend
- Java com Spring Boot ou Go
- Arquitetura de microsserviços e mensageria (Kafka)
- Kubernetes e AWS
- Inglês avançado (time internacional)
Desejável: Terraform, observabilidade (Grafana, Prometheus), PostgreSQL.`,
        skills: {
          create: [
            { skillId: await skill("Java"), required: true },
            { skillId: await skill("Spring Boot"), required: true },
            { skillId: await skill("Microsserviços"), required: true },
            { skillId: await skill("Kafka"), required: true },
            { skillId: await skill("Kubernetes"), required: true },
            { skillId: await skill("AWS"), required: true },
            { skillId: await skill("Inglês"), required: true },
            { skillId: await skill("Terraform"), required: false },
            { skillId: await skill("Observabilidade"), required: false },
            { skillId: await skill("PostgreSQL"), required: false },
          ],
        },
      },
    });

    await prisma.job.create({
      data: {
        title: "Desenvolvedor(a) Full Stack",
        companyId: varejo.id,
        status: "APPLIED",
        platform: "Site da empresa",
        appliedAt: day(2),
        description: `Venha construir a nova plataforma de e-commerce.
O que esperamos:
- Node.js e TypeScript no backend, React no frontend
- PostgreSQL e Redis
- Docker; desejável experiência com AWS
- Metodologias ágeis
- Ensino superior completo ou em andamento`,
        skills: {
          create: [
            { skillId: await skill("Node.js"), required: true },
            { skillId: await skill("TypeScript"), required: true },
            { skillId: await skill("React"), required: true },
            { skillId: await skill("PostgreSQL"), required: true },
            { skillId: await skill("Redis"), required: false },
            { skillId: await skill("Docker"), required: true },
            { skillId: await skill("AWS"), required: false },
            { skillId: await skill("Metodologias Ágeis"), required: false },
          ],
        },
      },
    });
  }

  if ((await prisma.resume.count()) === 0) {
    await prisma.resume.create({
      data: {
        name: "Currículo de exemplo (seed)",
        fileName: "exemplo.txt",
        filePath: null,
        text: RESUME_TEXT,
        pageCount: 1,
        isActive: true,
      },
    });
  }

  console.log("Seed concluído ✔");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
