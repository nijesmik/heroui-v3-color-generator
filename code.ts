interface ColorValue {
  r: number;
  g: number;
  b: number;
  a: number;
}

interface ColorSet {
  base: ColorValue;
  foreground: ColorValue;
  hover: ColorValue;
  soft: ColorValue;
  softForeground: ColorValue;
  softHover: ColorValue;
}

figma.showUI(__html__, { width: 520, height: 363 });

figma.ui.onmessage = async (msg: { type: string; colorName: string; colors: ColorSet }) => {
  if (msg.type === 'generate-variables') {
    try {
      await createVariables(msg.colorName, msg.colors);
      figma.notify(`Created ${msg.colorName} color variables!`);
      figma.ui.postMessage({ type: 'generate-success' });
    } catch (err) {
      figma.notify(`Error: ${err}`, { error: true });
      figma.ui.postMessage({ type: 'generate-error', error: String(err) });
    }
  }
};

async function createVariables(name: string, colors: ColorSet) {
  // Find existing collection or create new one
  const collections = await figma.variables.getLocalVariableCollectionsAsync();
  let collection = collections.find(c => c.name === 'HeroUI Colors');
  if (!collection) {
    collection = figma.variables.createVariableCollection('HeroUI Colors');
  }
  const modeId = collection.modes[0].modeId;

  // Get existing variables once (not inside loop)
  const existingVars = await figma.variables.getLocalVariablesAsync('COLOR');

  // Create 6 variables
  const variables = [
    { name: `${name}`, color: colors.base },
    { name: `${name}-foreground`, color: colors.foreground },
    { name: `${name}-hover`, color: colors.hover },
    { name: `${name}-soft`, color: colors.soft },
    { name: `${name}-soft-foreground`, color: colors.softForeground },
    { name: `${name}-soft-hover`, color: colors.softHover },
  ];

  for (const v of variables) {
    const found = existingVars.find(
      e => e.name === v.name && e.variableCollectionId === collection!.id
    );
    const variable = found || figma.variables.createVariable(v.name, collection!, 'COLOR');
    variable.setValueForMode(modeId, {
      r: v.color.r,
      g: v.color.g,
      b: v.color.b,
      a: v.color.a ?? 1,
    });
  }
}
