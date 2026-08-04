/**
 * RBasicsTutorial.jsx
 */
export const metadata = {
  slug:"r-basics-beginners",
  title:"R Basics for Research Data Analysis and Bioinformatics",
  description:"A beginner-friendly tutorial covering working directories, functions, importing/exporting data, and clipboard workflows in R.",
  tags:["R","Bioinformatics","Tutorial","Plant Science"],
  date:"2026-08-04",
  author:{
    name:"Ramesh R",
    affiliation:"Division of Plant Physiology, ICAR–IARI, New Delhi",
    photo:"https://rameshram96.github.io/Ramesh-Ramasamy/profile.jpg",
  },
};

export default function Article(){
return (
<div className="ob-article">
<h1>R Basics for Research Data Analysis and Bioinformatics</h1>
<h2>Introduction</h2>
<p>This tutorial introduces the R language for beginners working in research data analysis and bioinformatics. It covers working directories, functions, importing and exporting data, and clipboard workflows.</p>

<h2>1. Working Directory</h2>
<p>The working directory is the default folder R uses to read and write files.</p>
<pre className="ob-code"><code>{`getwd()

setwd("C:/Users/YourName/Documents/R_Project")

list.files()`}</code></pre>

<blockquote>Tip: Store scripts, raw data and results in separate folders and use relative paths whenever possible.</blockquote>

<h2>2. Functions and Arguments</h2>
<p>Functions make your code reusable.</p>
<pre className="ob-code"><code>{`mm2_to_cm2 <- function(area_mm2){
  area_mm2/100
}

mm2_to_cm2(2500)`}</code></pre>

<h3>Multiple arguments</h3>
<pre className="ob-code"><code>{`calc_relative_expression <- function(Ct_target,Ct_reference,Ct_calibrator){
  ddCt <- (Ct_target-Ct_reference)-Ct_calibrator
  2^(-ddCt)
}`}</code></pre>

<h2>3. Importing Data</h2>
<pre className="ob-code"><code>{`gene_data <- read.csv("data/gene_expression.csv")

phenotype_data <- read.table(
  "data/phenotype.txt",
  header=TRUE,
  sep="\t"
)

library(readxl)
rnaseq_counts <- read_excel(
  "data/rnaseq_counts.xlsx"
)`}</code></pre>

<h2>4. Reading from Clipboard</h2>
<pre className="ob-code"><code>{`library(clipr)

clip_data <- read_clip_tbl()

gene_ids <- read_clip()`}</code></pre>

<h2>5. Exporting Data</h2>
<pre className="ob-code"><code>{`write.csv(result_table,
          "results/result_table.csv",
          row.names=FALSE)

write.table(result_table,
            "results/result_table.txt",
            sep="\t",
            quote=FALSE,
            row.names=FALSE)

library(writexl)
write_xlsx(result_table,
           "results/result_table.xlsx")`}</code></pre>

<h2>6. Copying Results to Excel</h2>
<pre className="ob-code"><code>{`library(clipr)
write_clip(result_table)`}</code></pre>

<h2>Summary</h2>
<table><thead><tr><th>Task</th><th>Function</th></tr></thead><tbody>
<tr><td>Working directory</td><td><code>getwd()</code>, <code>setwd()</code></td></tr>
<tr><td>Import CSV</td><td><code>read.csv()</code></td></tr>
<tr><td>Import Excel</td><td><code>read_excel()</code></td></tr>
<tr><td>Export CSV</td><td><code>write.csv()</code></td></tr>
<tr><td>Export Excel</td><td><code>write_xlsx()</code></td></tr>
</tbody></table>

<h2>Practice Exercise</h2>
<p>Import a qPCR dataset, calculate relative expression using a custom function, and export the results as CSV and Excel.</p>
</div>
);}
