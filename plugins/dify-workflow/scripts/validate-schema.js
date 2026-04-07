#!/usr/bin/env node
/**
 * Dify Workflow DSL Validator
 * Usage: node validate-schema.js <path-to-workflow.yaml>
 * Output: JSON with { valid: boolean, errors: string[], warnings: string[] }
 */

const fs = require("fs");
const path = require("path");
const yaml = require("js-yaml");

const VALID_MODES = ["workflow", "advanced-chat"];
const VALID_NODE_TYPES = [
  "start",
  "end",
  "answer",
  "llm",
  "knowledge-retrieval",
  "question-classifier",
  "if-else",
  "code",
  "template-transform",
  "http-request",
  "variable-aggregator",
  "variable-assigner",
  "iteration",
  "parameter-extractor",
  "tool",
];

function validate(filePath) {
  const errors = [];
  const warnings = [];

  // Load YAML
  let doc;
  try {
    const content = fs.readFileSync(filePath, "utf8");
    doc = yaml.load(content);
  } catch (e) {
    return {
      valid: false,
      errors: [`Failed to parse YAML: ${e.message}`],
      warnings: [],
    };
  }

  if (!doc || typeof doc !== "object") {
    return {
      valid: false,
      errors: ["Document is empty or not an object"],
      warnings: [],
    };
  }

  // Top-level structure
  const requiredTopLevel = ["app", "kind", "version", "workflow"];
  for (const key of requiredTopLevel) {
    if (!doc[key]) errors.push(`Missing required top-level field: ${key}`);
  }

  if (doc.kind && doc.kind !== "app") {
    errors.push(`Invalid kind: "${doc.kind}" (must be "app")`);
  }

  // App fields
  if (doc.app) {
    if (!doc.app.name) errors.push("Missing app.name");
    if (!doc.app.mode) errors.push("Missing app.mode");
    if (doc.app.mode && !VALID_MODES.includes(doc.app.mode)) {
      errors.push(
        `Invalid app.mode: "${doc.app.mode}" (must be one of: ${VALID_MODES.join(", ")})`,
      );
    }
  }

  // Workflow graph
  const graph = doc.workflow && doc.workflow.graph;
  if (!graph) {
    errors.push("Missing workflow.graph");
    return { valid: errors.length === 0, errors, warnings };
  }

  const nodes = graph.nodes || [];
  const edges = graph.edges || [];

  if (nodes.length === 0) errors.push("workflow.graph.nodes is empty");

  // Node validation
  const nodeIds = new Set();
  let startCount = 0;
  let endCount = 0;

  for (const node of nodes) {
    if (!node.id) {
      errors.push("Node missing id");
      continue;
    }
    if (nodeIds.has(node.id)) errors.push(`Duplicate node id: "${node.id}"`);
    nodeIds.add(node.id);

    if (node.type !== "custom") {
      warnings.push(
        `Node "${node.id}" outer type is "${node.type}" (expected "custom")`,
      );
    }
    if (!node.position) errors.push(`Node "${node.id}" missing position`);
    if (!node.positionAbsolute)
      warnings.push(
        `Node "${node.id}" missing positionAbsolute (should mirror position)`,
      );
    if (!node.data) {
      errors.push(`Node "${node.id}" missing data`);
      continue;
    }
    if (!node.data.type) errors.push(`Node "${node.id}" missing data.type`);
    if (!node.data.title) warnings.push(`Node "${node.id}" missing data.title`);
    if (node.data.selected !== false)
      warnings.push(`Node "${node.id}" data.selected should be false`);

    if (node.data.type === "start") startCount++;
    if (node.data.type === "end" || node.data.type === "answer") endCount++;

    if (node.data.type && !VALID_NODE_TYPES.includes(node.data.type)) {
      warnings.push(`Node "${node.id}" has unknown type: "${node.data.type}"`);
    }
  }

  if (startCount === 0) errors.push("No start node found");
  if (startCount > 1) errors.push(`Multiple start nodes found: ${startCount}`);
  if (endCount === 0) errors.push("No end or answer node found");

  // Edge validation
  for (const edge of edges) {
    if (!edge.id) warnings.push("Edge missing id");
    if (!edge.source) errors.push(`Edge "${edge.id || "?"}" missing source`);
    if (!edge.target) errors.push(`Edge "${edge.id || "?"}" missing target`);
    if (!edge.sourceHandle)
      warnings.push(`Edge "${edge.id || "?"}" missing sourceHandle`);

    if (edge.source && !nodeIds.has(edge.source)) {
      errors.push(
        `Edge "${edge.id}" source "${edge.source}" does not match any node id`,
      );
    }
    if (edge.target && !nodeIds.has(edge.target)) {
      errors.push(
        `Edge "${edge.id}" target "${edge.target}" does not match any node id`,
      );
    }
    if (edge.targetHandle && edge.targetHandle !== "target") {
      warnings.push(
        `Edge "${edge.id}" has unusual targetHandle: "${edge.targetHandle}"`,
      );
    }
  }

  // Check all non-terminal nodes have outgoing edges
  const nodesWithOutgoing = new Set(edges.map((e) => e.source));
  for (const node of nodes) {
    const nodeType = node.data && node.data.type;
    if (nodeType === "end" || nodeType === "answer") continue;
    if (!nodesWithOutgoing.has(node.id)) {
      errors.push(`Node "${node.id}" (${nodeType}) has no outgoing edge`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

const filePath = process.argv[2];
if (!filePath) {
  console.error("Usage: node validate-schema.js <path-to-workflow.yaml>");
  process.exit(1);
}

const result = validate(path.resolve(filePath));
console.log(JSON.stringify(result, null, 2));
process.exit(result.valid ? 0 : 1);
