import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { matchJob } from "./match";
import type { Block, Reading } from "./reading";

const runs = (text: string) => [{ text }];
const BLOCKS: Block[] = [
    { kind: "heading", text: "WORK EXPERIENCE" },
    { kind: "entry", runs: runs("Engine Co (via Agency)"), right: "1843", first: true },
    { kind: "entry", runs: runs("Programmer"), first: false },
    { kind: "bullet", runs: runs("Debug production issues and review code.") },
    { kind: "heading", text: "PROJECTS" },
    { kind: "entry", runs: [{ text: "Loom - A weaving CLI. " }, { text: "[GitHub]", url: "git.example" }], first: true },
    { kind: "bullet", runs: runs("Tech Stack: Node.js, PostgreSQL, OAuth2.") },
    { kind: "heading", text: "OPEN SOURCE" },
    { kind: "bullet", runs: runs("Fixed a bug.") },
    { kind: "heading", text: "SKILLS" },
    { kind: "pair", label: "Languages", runs: runs("TypeScript, C, C++") },
    { kind: "pair", label: "Frameworks", runs: runs("ReactJS, NodeJS") },
];
const RESUME: Reading = { name: "Ada", contact: [], blocks: BLOCKS };
const match = (job: string) => matchJob(job, RESUME);
const names = (job: string) => ({ both: match(job).both.map((b) => b.name), missing: match(job).missing });

describe("matchJob", () => {
    test("says where each skill is: the entry, or the section outside one", () => {
        assert.deepEqual(match("Node.js and TypeScript").both, [
            { name: "Node.js", where: ["Loom", "Skills"] },
            { name: "TypeScript", where: ["Skills"] },
        ]);
    });
    test("names an entry without its agency, its description or its links", () => {
        assert.deepEqual(match("debugging production, Postgres").both.map((b) => b.where), [["Loom"], ["Engine Co"]]);
    });
    test("knows a skill by its other names", () => {
        assert.deepEqual(names("postgres, react, node, oauth"), { both: ["Node.js", "React", "PostgreSQL", "OAuth"], missing: [] });
    });
    test("lists what the job asks for and the resume doesn't name", () => {
        assert.deepEqual(names("Docker, k8s and CI/CD; TypeScript"), { both: ["TypeScript"], missing: ["Docker", "Kubernetes", "CI/CD"] });
    });
    test("doesn't take one skill for another inside a longer name", () => {
        assert.deepEqual(names("Node.js"), { both: ["Node.js"], missing: [] });
        assert.deepEqual(names("JavaScript"), { both: [], missing: ["JavaScript"] });
        assert.deepEqual(names("React Native"), { both: [], missing: ["React Native"] });
    });
    test("doesn't take a link's label for a skill", () => {
        assert.deepEqual(names("GitHub"), { both: [], missing: ["GitHub"] });
    });
    test("takes C and Go only where they mean the languages", () => {
        assert.deepEqual(names("C or Go developer"), { both: ["C"], missing: ["Go"] });
        assert.deepEqual(names("You'll go far, ready to go, and so on. Plan c, category C++"), { both: ["C++"], missing: [] });
    });
    test("reads a list's label as well as the list", () => {
        const resume: Reading = { ...RESUME, blocks: [{ kind: "heading", text: "SKILLS" }, { kind: "pair", label: "Databases", runs: runs("Oracle") }] };
        assert.deepEqual(matchJob("databases", resume).both, [{ name: "Databases", where: ["Skills"] }]);
    });
    test("counts a section heading as naming it", () => {
        assert.deepEqual(match("open source work").both, [{ name: "Open source", where: ["a section of its own"] }]);
    });
    test("marks what it found, in any case, but C only as a capital", () => {
        const { mark } = match("postgres, C, code reviews");
        assert.ok(mark);
        assert.deepEqual("POSTGRES c C C++ Review code recoded".match(mark), ["POSTGRES", "C", "Review code"]);
    });
    test("knows .NET inside ASP.NET", () => {
        assert.deepEqual(names("ASP.NET Core").missing, [".NET"]);
    });
    test("doesn't take ordinary words for skills", () => {
        const job = "Series C startup, express your ideas clearly with swift replies, spring 2027 or Spring 2027 start, spark joy, maintain CI/CD pipelines";
        assert.deepEqual(names(job).missing, ["CI/CD"]);
        assert.deepEqual(names("C, Swift, Express.js, spring boot, Spark, data pipelines").missing, ["Swift", "Express", "Spring Boot", "Spark", "Data pipelines"]);
    });
    test("finds nothing in nothing", () => {
        assert.deepEqual(match("hello there"), { both: [], missing: [], mark: null });
    });
    test("stays quick on a very long paste", () => {
        const started = performance.now();
        match("We use Node.js, PostgreSQL and [brackets [[[ ".repeat(5000));
        assert.ok(performance.now() - started < 1500);
    });
});
