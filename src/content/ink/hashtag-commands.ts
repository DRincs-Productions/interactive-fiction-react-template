import { PendingLabelAction } from "@/lib/stores/pending-label-action-store";
import { getChapterCounter, getChapterName, setChapter } from "@/lib/utils/chapter-utility";
import { requireLinkClickToContinue } from "@/lib/utils/continue-lock-utility";
import { assetAliasIds, bundleIds, characterIdsEnum } from "@/pixi-vn.keys.gen";
import { type LabelIdType, RegisteredLabels, narration } from "@drincs/pixi-vn";
import { addBaseHashtagCommands, HashtagCommands, VariableGetter } from "@drincs/pixi-vn-ink";
import { RegisteredCharacters } from "@drincs/pixi-vn/characters";
import { achievements } from "@drincs/roves-api/achievements";
import zod from "zod";

addBaseHashtagCommands({
    bundleIds,
    assetAliasIds,
    sections: { canvas: false },
});

const pageCommand = {
    name: "page",
    description: "Opens a new book page or waits for the reader before the story ends.",
    validation: zod.union([
        zod.tuple([zod.literal("page"), zod.string()]),
        zod.tuple([zod.literal("page"), zod.string(), zod.literal("from"), zod.literal("choice")]),
        zod.tuple([zod.literal("page"), zod.string(), zod.literal("after"), zod.literal("line")]),
    ]),
};

type InkMapperOperation = ReturnType<Parameters<typeof HashtagCommands.addMapper>[0]>;

HashtagCommands.addMapper((script, step) => {
    step.goNextStep = script[2] === "after";
    // Ink uses this internal operation for tags that run at play time.
    return {
        type: "operationtoconvert",
        values: [script.join(" ")],
    } as unknown as InkMapperOperation;
}, pageCommand);

HashtagCommands.add(async (script, props) => {
    if (script[1] === "end" && script.length === 2) {
        const labelId = narration.labels.current?.id;
        if (!labelId) return false;
        PendingLabelAction.setClose(labelId as LabelIdType, () => narration.continue(props));
        return true;
    }

    const label = RegisteredLabels.get(script[1] as LabelIdType);
    if (!label) return false;

    // Ink calls a generated label for each choice. Leave that label before
    // replacing the story label, so the choice starts a new page.
    if (script[2] === "from") narration.labels.closeCurrent();
    await narration.jump(label, props);
    return true;
}, pageCommand);

HashtagCommands.add(
    async (script, { navigate }) => {
        await navigate({ to: script[1] });
        return true;
    },
    {
        name: "navigate",
        description: `Navigates to a specified route within the game.

\`\`\`ink
# navigate <route>
\`\`\``,
        validation: zod.tuple([zod.literal("navigate"), zod.string()]),
    },
);

HashtagCommands.add(
    async (script) => {
        const character = RegisteredCharacters.get(script[1]);
        const name = script.length === 4 ? narration.input.value : script[2];
        if (character && typeof name === "string" && name) {
            character.name = name;
        }
        return true;
    },
    {
        name: "character rename",
        description: `Renames a character in the game.

\`\`\`ink
# rename <characterId> <newName>
# rename <characterId> from input
\`\`\``,
        validation: zod.union([
            zod.tuple([zod.literal("rename"), zod.enum(characterIdsEnum), zod.string()]),
            zod.tuple([
                zod.literal("rename"),
                zod.enum(characterIdsEnum),
                zod.literal("from"),
                zod.literal("input"),
            ]),
        ]),
    },
);

HashtagCommands.add(
    async (script) => {
        await achievements.unlock(script[2]);
        return true;
    },
    {
        name: "achievement",
        description: `Unlocks an achievement on the active platform (e.g. Steam) via Roves.

\`\`\`ink
# unlock achievement <achievementId>
\`\`\``,
        validation: zod.tuple([zod.literal("unlock"), zod.literal("achievement"), zod.string()]),
    },
);

HashtagCommands.add(
    (script) => {
        setChapter(script[1]);
        return true;
    },
    {
        name: "chapter",
        description: `Starts a new chapter: increments the chapter counter and records its name. Pass a translation key (namespace "narration"), not translated text.

\`\`\`ink
# chapter <translationKey>
\`\`\`

Read it back in Ink with the variables \`chapter_counter\` and \`chapter_name\`.`,
        validation: zod.tuple([zod.literal("chapter"), zod.string().min(1)]),
    },
);

HashtagCommands.add(
    () => {
        requireLinkClickToContinue();
        return true;
    },
    {
        name: "require link",
        description: `Blocks continue until the player follows a Markdown story link. Use it in the same step as the link.

\`\`\`ink
# require link
[Read the notice](notice_board)
\`\`\``,
        validation: zod.tuple([zod.literal("require"), zod.literal("link")]),
    },
);

// Ink reads of these variables are served by the chapter utility instead of plain storage.
VariableGetter.add((value, next) => {
    const logic = value as { type?: string; storageOperationType?: string; key?: unknown };
    if (logic?.type === "value" && logic.storageOperationType === "get") {
        if (logic.key === "chapter_counter") return getChapterCounter() as typeof value;
        if (logic.key === "chapter_name") return getChapterName() as typeof value;
    }
    return next(value);
});
