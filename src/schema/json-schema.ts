import { z } from "zod";
import { FactoryBlueprintSchema } from "./factory-schema.js";

export function exportFactoryJsonSchema(): Record<string, unknown> {
  const schema = z.toJSONSchema(FactoryBlueprintSchema, {
    target: "draft-2020-12"
  }) as Record<string, unknown>;

  return {
    ...schema,
    $id: "https://raw.githubusercontent.com/zanuka/maglio/main/schemas/factory.schema.json",
    title: "Maglio Factory Blueprint",
    description: "Declarative blueprint schema for .maglio/factory.yaml"
  };
}
