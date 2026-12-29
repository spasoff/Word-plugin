/**
 * Writes manifest.xml and public/shortcuts.json from src/addin/formats.ts, so the ribbon,
 * the shortcuts and the task pane always list the same formats.
 *
 *   node scripts/build-manifest.ts                      # dev: https://localhost:3000
 *   BASE_URL=https://example.com node scripts/build-manifest.ts [out.xml]
 */
import { writeFileSync } from 'node:fs';
import { APPLY_ACTION, APPLY_KEY, COMPANY_ACTION, FORMATS, LANG_ACTIONS, type Format } from '../src/addin/formats.ts';

const BASE = (process.env.BASE_URL ?? 'https://localhost:3000').replace(/\/$/, '');
const OUT = process.argv[2] ?? 'manifest.xml';
const VERSION = '1.0.0.0'; // Office requires 1.0 or higher
const ID = 'df38cf77-2704-4706-9838-fb9e42994ede';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const shortStrings: string[] = [];
const longStrings: string[] = [];
const images = new Set<string>();

function str(list: string[], id: string, bg: string, en: string): string {
  list.push(`        <bt:String id="${id}" DefaultValue="${esc(bg)}"><bt:Override Locale="en-US" Value="${esc(en)}" /></bt:String>`);
  return id;
}

function icon(name: string, indent: string): string {
  for (const size of [16, 32, 80]) images.add(name + '.' + size);
  return [16, 32, 80].map((s) => `${indent}<bt:Image size="${s}" resid="Icon.${name}.${s}" />`).join('\n');
}

interface Button { id: string; icon: string; bg: string; en: string; tipBg: string; tipEn: string; action: string; enabled?: boolean }

function button(b: Button): string {
  const label = str(shortStrings, `${b.id}.Label`, b.bg, b.en);
  const tip = str(longStrings, `${b.id}.Tip`, b.tipBg, b.tipEn);
  const action = b.action === 'ShowTaskpane'
    ? `<Action xsi:type="ShowTaskpane"><TaskpaneId>NumWords.Pane</TaskpaneId><SourceLocation resid="Taskpane.Url" /></Action>`
    : `<Action xsi:type="ExecuteFunction"><FunctionName>${b.action}</FunctionName></Action>`;
  return `                <Control xsi:type="Button" id="NumWords.${b.id}">
                  <Label resid="${label}" />
                  <Supertip><Title resid="${label}" /><Description resid="${tip}" /></Supertip>
                  <Icon>
${icon(b.icon, '                    ')}
                  </Icon>
                  ${action}${b.enabled === false ? '\n                  <Enabled>false</Enabled>' : ''}
                </Control>`;
}

function formatButton(f: Format): string {
  const key = f.key ? ` (Ctrl+Alt+Shift+${f.key})` : '';
  return button({
    id: f.action, icon: f.icon, bg: f.label.bg, en: f.label.en, action: f.action,
    tipBg: `Изписва маркираното число с думи като „${f.label.bg}“ и го добавя в скоби след него.${key}`,
    tipEn: `Writes the selected number in words as "${f.label.en}" and adds it in brackets after it.${key}`,
  });
}

function group(id: string, bg: string, en: string, groupIcon: string, controls: string[]): string {
  const label = str(shortStrings, `Group.${id}`, bg, en);
  return `              <Group id="NumWords.Group.${id}">
                <Label resid="${label}" />
                <Icon>
${icon(groupIcon, '                  ')}
                </Icon>
${controls.join('\n')}
              </Group>`;
}

const pick = (...kinds: string[]) => FORMATS.filter((f) => kinds.includes(f.kind)).map(formatButton);

const groups = [
  group('Suggest', 'Предложение', 'Suggestion', 'apply', [
    button({
      id: 'Apply', icon: 'apply', bg: 'Приложи', en: 'Apply', action: APPLY_ACTION,
      tipBg: `Прилага предложения формат: познава вида по символите ($, %, кв.м.) или повтаря последния избор. (Ctrl+Alt+Shift+${APPLY_KEY})`,
      tipEn: `Applies the suggested format: recognised from symbols ($, %, sq. m) or the last one used. (Ctrl+Alt+Shift+${APPLY_KEY})`,
    }),
    button({
      id: 'Panel', icon: 'panel', bg: 'Панел', en: 'Panel', action: 'ShowTaskpane',
      tipBg: 'Отваря панела с предложение и преглед на резултата преди вмъкване.',
      tipEn: 'Opens the panel with a suggestion and a preview before inserting.',
    }),
  ]),
  // The button of the current language is greyed out; Bulgarian is the default, so it starts greyed.
  group('Lang', 'Език', 'Language', 'lang-bg', [
    button({
      id: LANG_ACTIONS.bg, icon: 'lang-bg', bg: 'Български', en: 'Bulgarian', action: LANG_ACTIONS.bg, enabled: false,
      tipBg: 'Думите се пишат на български. Сивият бутон е избраният език.',
      tipEn: 'Words are written in Bulgarian. The greyed-out button is the selected language.',
    }),
    button({
      id: LANG_ACTIONS.en, icon: 'lang-en', bg: 'English', en: 'English', action: LANG_ACTIONS.en,
      tipBg: 'Думите се пишат на английски. Сивият бутон е избраният език.',
      tipEn: 'Words are written in English. The greyed-out button is the selected language.',
    }),
  ]),
  group('Numbers', 'Числа', 'Numbers', 'number', pick('number', 'ordinal', 'percent', 'fraction', 'fractionOver')),
  group('Money', 'Пари', 'Money', 'eur', pick('eur', 'bgn', 'usd')),
  group('Measures', 'Мерки', 'Measures', 'sqm', pick('meter', 'sqm', 'cubic', 'decare')),
  group('Other', 'Дати и номера', 'Dates and IDs', 'date', pick('date', 'time', 'id', 'idDigits')),
  group('Company', 'Фирми', 'Companies', 'company', [
    button({
      id: COMPANY_ACTION, icon: 'company', bg: 'Фирма', en: 'Company', action: COMPANY_ACTION,
      tipBg: 'Проверява в Търговския регистър фирмата с ЕИК под курсора: име, седалище и представляващи.',
      tipEn: 'Checks the company with the UIC at the cursor in the Bulgarian Trade Register: name, seat and representatives.',
    }),
  ]),
];

const tabLabel = str(shortStrings, 'Tab.Label', 'Цифри с думи', 'Numbers to Words');
const gsTitle = str(shortStrings, 'GetStarted.Title', 'Цифри с думи е готов', 'Numbers to Words is ready');
const gsDesc = str(longStrings, 'GetStarted.Desc', 'Маркирайте число и натиснете бутон от раздела „Цифри с думи“.', 'Select a number and press a button on the Numbers to Words tab.');

const manifest = `<?xml version="1.0" encoding="UTF-8"?>
<!-- Generated by scripts/build-manifest.ts. Edit that script, not this file. -->
<OfficeApp xmlns="http://schemas.microsoft.com/office/appforoffice/1.1"
           xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
           xmlns:bt="http://schemas.microsoft.com/office/officeappbasictypes/1.0"
           xmlns:ov="http://schemas.microsoft.com/office/taskpaneappversionoverrides"
           xsi:type="TaskPaneApp">
  <Id>${ID}</Id>
  <Version>${VERSION}</Version>
  <ProviderName>Цифри с думи</ProviderName>
  <DefaultLocale>bg-BG</DefaultLocale>
  <DisplayName DefaultValue="Цифри с думи">
    <Override Locale="en-US" Value="Numbers to Words" />
  </DisplayName>
  <Description DefaultValue="Изписва маркирани числа, суми, проценти, площи, дати и идентификатори с думи на български и английски.">
    <Override Locale="en-US" Value="Writes selected numbers, amounts, percentages, areas, dates and IDs in words, in Bulgarian and English." />
  </Description>
  <IconUrl DefaultValue="${BASE}/assets/logo-32.png" />
  <HighResolutionIconUrl DefaultValue="${BASE}/assets/logo-64.png" />
  <SupportUrl DefaultValue="https://github.com/spasoff/Word-plugin" />
  <AppDomains>
    <AppDomain>${new URL(BASE).origin}</AppDomain>
  </AppDomains>
  <Hosts>
    <Host Name="Document" />
  </Hosts>
  <Requirements>
    <Sets DefaultMinVersion="1.1">
      <Set Name="WordApi" MinVersion="1.3" />
    </Sets>
  </Requirements>
  <DefaultSettings>
    <SourceLocation DefaultValue="${BASE}/taskpane.html" />
  </DefaultSettings>
  <Permissions>ReadWriteDocument</Permissions>
  <VersionOverrides xmlns="http://schemas.microsoft.com/office/taskpaneappversionoverrides" xsi:type="VersionOverridesV1_0">
    <Hosts>
      <Host xsi:type="Document">
        <Runtimes>
          <Runtime resid="Taskpane.Url" lifetime="long" />
        </Runtimes>
        <DesktopFormFactor>
          <GetStarted>
            <Title resid="${gsTitle}" />
            <Description resid="${gsDesc}" />
            <LearnMoreUrl resid="Help.Url" />
          </GetStarted>
          <FunctionFile resid="Taskpane.Url" />
          <ExtensionPoint xsi:type="PrimaryCommandSurface">
            <CustomTab id="NumWords.Tab">
${groups.join('\n')}
              <Label resid="${tabLabel}" />
            </CustomTab>
          </ExtensionPoint>
        </DesktopFormFactor>
      </Host>
    </Hosts>
    <Resources>
      <bt:Images>
${[...images].sort().map((i) => {
    const [name, size] = i.split('.');
    return `        <bt:Image id="Icon.${name}.${size}" DefaultValue="${BASE}/assets/${name}-${size}.png" />`;
  }).join('\n')}
      </bt:Images>
      <bt:Urls>
        <bt:Url id="Taskpane.Url" DefaultValue="${BASE}/taskpane.html" />
        <bt:Url id="Help.Url" DefaultValue="https://github.com/spasoff/Word-plugin" />
      </bt:Urls>
      <bt:ShortStrings>
${shortStrings.join('\n')}
      </bt:ShortStrings>
      <bt:LongStrings>
${longStrings.join('\n')}
      </bt:LongStrings>
    </Resources>
  </VersionOverrides>
  <ExtendedOverrides Url="${BASE}/shortcuts.json" />
</OfficeApp>
`;

writeFileSync(OUT, manifest);

const shortcuts = {
  actions: [
    { id: APPLY_ACTION, type: 'ExecuteFunction', name: 'Приложи предложението' },
    ...FORMATS.filter((f) => f.key).map((f) => ({ id: f.action, type: 'ExecuteFunction', name: `С думи: ${f.label.bg}` })),
  ],
  shortcuts: [
    { action: APPLY_ACTION, key: { default: `Ctrl+Alt+Shift+${APPLY_KEY}` } },
    ...FORMATS.filter((f) => f.key).map((f) => ({ action: f.action, key: { default: `Ctrl+Alt+Shift+${f.key}` } })),
  ],
};
writeFileSync('public/shortcuts.json', JSON.stringify(shortcuts, null, 2) + '\n');
console.log(`Wrote ${OUT} and public/shortcuts.json for ${BASE}`);
