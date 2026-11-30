#!/usr/bin/env node
import { runCli } from "../cli/program.js";

const exitCode = await runCli();
process.exitCode = exitCode;
