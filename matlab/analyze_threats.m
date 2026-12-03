%% analyze_threats.m
% Did cyber threats grow faster as AI grew?
%
% Compares four threat measures against AI research growth (arXiv CS
% papers per year) and tests three things for each one:
%   1. Raw correlation with AI growth (inflated, because both trend up over time)
%   2. Correlation of year-over-year changes (removes the shared time trend)
%   3. Whether 2023+ came in above the pre-ChatGPT (2015-2022) trend
%
% Run from the repo root or the matlab/ folder:
%   >> cd matlab
%   >> analyze_threats
%
% Output:
%   ../public/results.json   (the website reads this)
%   figures/*.png            (static charts)

clear; clc;

here     = fileparts(mfilename('fullpath'));
dataDir  = fullfile(here, '..', 'data');
outJson  = fullfile(here, '..', 'public', 'results.json');
figDir   = fullfile(here, 'figures');
if ~exist(figDir, 'dir'), mkdir(figDir); end

CUTOFF_YEAR = 2022;   % ChatGPT launched Nov 2022: last "before" year

%% 1. Load data
ai   = readtable(fullfile(dataDir, 'arxiv_cs.csv'));
cve  = readtable(fullfile(dataDir, 'cve_published.csv'));
kev  = readtable(fullfile(dataDir, 'kev_by_cve_year.csv'));
ic3  = readtable(fullfile(dataDir, 'ic3.csv'));

ai = ai(~isnan(ai.CSArticles), :);   % drop years with no data yet

% Each threat series: key, display name, unit, years, values, source
series = {
  'cve',        'CVEs published',            'vulnerabilities', cve.Year, cve.CVEsPublished,  'NVD (via Safeguard yearly counts)'
  'kev',        'Exploited CVEs (CISA KEV)', 'vulnerabilities', kev.Year, kev.ExploitedCVEs,  'CISA Known Exploited Vulnerabilities catalog, by CVE year'
  'ic3_count',  'Cybercrime complaints',     'complaints',      ic3.Year, ic3.Complaints,     'FBI IC3 Internet Crime Reports'
  'ic3_loss',   'Cybercrime losses',         'USD',             ic3.Year, ic3.LossesUSD,      'FBI IC3 Internet Crime Reports'
};

results = struct('key', {}, 'name', {}, 'unit', {}, 'source', {}, ...
                 'years', {}, 'values', {}, 'r_raw', {}, 'n_raw', {}, ...
                 'r_diff', {}, 'n_diff', {}, 'cagr_pre', {}, 'cagr_post', {}, ...
                 'excess_post_pct', {}, 'proj_years', {}, 'proj_values', {});

%% 2. Analyze each series
for i = 1:size(series, 1)
    [key, name, unit, yrs, vals, src] = series{i, :};
    yrs = yrs(:); vals = vals(:);

    % --- 2a. Raw correlation on overlapping years
    [common, ia, ib] = intersect(yrs, ai.Year);
    x = ai.CSArticles(ib);
    y = vals(ia);
    R = corrcoef(x, y);
    rRaw = R(1, 2);

    % --- 2b. Correlation of year-over-year % change (log differences)
    % Only use pairs of back-to-back years, so a gap in the data never
    % gets treated as a one-year change.
    consecutive = diff(common) == 1;
    dx = diff(log(x));  dx = dx(consecutive);
    dy = diff(log(y));  dy = dy(consecutive);
    if numel(dx) >= 3
        Rd = corrcoef(dx, dy);
        rDiff = Rd(1, 2);
    else
        rDiff = NaN;
    end

    % --- 2c. Pre-ChatGPT trend vs what actually happened
    % Fit exponential growth (straight line on log scale) to 2015-2022,
    % then project it forward and compare with 2023+.
    pre  = yrs >= 2015 & yrs <= CUTOFF_YEAR;
    post = yrs >  CUTOFF_YEAR;
    p = polyfit(yrs(pre), log(vals(pre)), 1);
    projYears = (CUTOFF_YEAR:max(yrs))';
    projVals  = exp(polyval(p, projYears));
    actualPost = vals(post);
    projPost   = exp(polyval(p, yrs(post)));
    excessPct  = mean(actualPost ./ projPost - 1) * 100;

    % Compound annual growth rate before and after the cutoff
    preYrs  = yrs(pre);
    v0 = vals(yrs == min(preYrs));  v1 = vals(yrs == CUTOFF_YEAR);
    vEnd = vals(yrs == max(yrs));
    cagrPre  = ((v1 / v0)^(1 / (CUTOFF_YEAR - min(preYrs))) - 1) * 100;
    cagrPost = ((vEnd / v1)^(1 / (max(yrs) - CUTOFF_YEAR)) - 1) * 100;

    results(end+1) = struct('key', key, 'name', name, 'unit', unit, 'source', src, ...
        'years', yrs', 'values', vals', 'r_raw', rRaw, 'n_raw', numel(common), ...
        'r_diff', rDiff, 'n_diff', numel(dx), 'cagr_pre', cagrPre, 'cagr_post', cagrPost, ...
        'excess_post_pct', excessPct, 'proj_years', projYears', 'proj_values', projVals');

    fprintf('%-28s r_raw=%5.2f (n=%d)  r_diff=%5.2f (n=%d)  CAGR %5.1f%% -> %5.1f%%  vs trend %+6.1f%%\n', ...
        name, rRaw, numel(common), rDiff, numel(dx), cagrPre, cagrPost, excessPct);
end

%% 3. Charts
% Growth index: every series = 100 in 2017, the first year all of them share
fig = figure('Color', 'w', 'Position', [100 100 1100 600]);
hold on;
idx = @(yy, vv) vv / vv(yy == 2017) * 100;
plot(ai.Year, idx(ai.Year, ai.CSArticles), 'k-o', 'LineWidth', 2.5, 'DisplayName', 'AI research (arXiv CS)');
for i = 1:numel(results)
    plot(results(i).years, idx(results(i).years, results(i).values), '-o', ...
        'LineWidth', 1.8, 'DisplayName', results(i).name);
end
xline(2022.9, '--', 'ChatGPT launch', 'LabelVerticalAlignment', 'top', 'HandleVisibility', 'off');
set(gca, 'YScale', 'log');
grid on; legend('Location', 'northwest');
xlabel('Year'); ylabel('Growth index (2017 = 100, log scale)');
title('AI research growth vs. cyber threat measures');
exportgraphics(fig, fullfile(figDir, 'growth_index.png'), 'Resolution', 200);

fig2 = figure('Color', 'w', 'Position', [100 100 900 450]);
b = bar(categorical({results.name}), [[results.r_raw]' [results.r_diff]']);
b(1).DisplayName = 'Raw correlation';
b(2).DisplayName = 'Year-over-year change correlation';
ylim([-1 1]); grid on; legend('Location', 'southoutside', 'Orientation', 'horizontal');
ylabel('Pearson r with AI research growth');
title('Correlation drops once the shared time trend is removed');
exportgraphics(fig2, fullfile(figDir, 'correlations.png'), 'Resolution', 200);

%% 4. Write results for the website
out.generated_by  = 'MATLAB analyze_threats.m';
out.generated_at  = char(datetime('now', 'Format', 'yyyy-MM-dd'));
out.cutoff_year   = CUTOFF_YEAR;
out.ai = struct('name', 'AI research (arXiv CS papers)', 'source', 'arXiv yearly CS article counts', ...
                'years', ai.Year', 'values', ai.CSArticles');
out.series = results;

fid = fopen(outJson, 'w');
fprintf(fid, '%s', jsonencode(out, 'PrettyPrint', true));
fclose(fid);
fprintf('\nWrote %s\n', outJson);
