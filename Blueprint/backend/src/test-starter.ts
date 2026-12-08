import "dotenv/config";
import { draftStarter } from "./service/ai.service.js";
import {
  STARTER_SYSTEM_PROMPT,
  StarterRequestSchema,
  buildStarterPrompt,
  sanitizeStarter,
  type StarterRequest,
} from "./starter.js";

// Drafts a starter plan for each of the three test ideas and prints it, with what the clean-up had
// to fix. Few or no repairs means the prompt is doing its job. Run with: npm run test:starter

const IDEAS: Record<string, unknown> = {
  assignments: {
    app: "An assignment tracker for college students",
    actions: ["Add an assignment", "Mark it done", "See what's due this week"],
    saved: "User accounts, assignments and due dates",
    never: "An assignment without a due date",
  },
  recipes: {
    app: "A recipe saver for people who cook at home",
    actions: ["Save a recipe from a link", "Search my recipes", "Make a shopping list"],
    saved: "Recipes, photos and shopping lists",
    never: "Two recipes with the same name",
  },
  workouts: {
    app: "A workout log for gym beginners",
    actions: ["Log a workout", "See my progress", "Log in"],
    saved: "",
    never: "",
  },
};

function show(name: string, req: StarterRequest, plan: ReturnType<typeof sanitizeStarter>["plan"]) {
  const title = new Map(plan.boxes.map((box) => [box.key, box.title]));
  console.log(`\n=== ${name}: ${req.app}`);
  console.log("Boxes:");
  for (const box of plan.boxes) console.log(`  [${box.from}] ${box.title}${box.description ? ` - ${box.description}` : ""}`);
  console.log("Arrows:");
  for (const link of plan.links) {
    console.log(`  ${title.get(link.from)} -> ${title.get(link.to)}${link.label ? ` (${link.label})` : ""}`);
  }
  console.log("Rules:");
  for (const rule of plan.rules) console.log(`  on ${title.get(rule.boxKey)}: ${rule.text}`);
  console.log("Still up to you:");
  for (const gap of plan.gaps) console.log(`  - ${gap}`);
}

async function main() {
  let totalRepairs = 0;
  for (const [name, answers] of Object.entries(IDEAS)) {
    const req = StarterRequestSchema.parse(answers);
    const draft = await draftStarter(STARTER_SYSTEM_PROMPT, buildStarterPrompt(req));
    const { plan, repairs } = sanitizeStarter(draft, req);
    show(name, req, plan);
    console.log(repairs.length === 0 ? "Repairs: none" : `Repairs:\n${repairs.map((r) => `  ! ${r}`).join("\n")}`);
    totalRepairs += repairs.length;
  }
  console.log(`\n${totalRepairs} repair(s) in total.`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
