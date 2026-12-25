# Employee Management System Using Shell Script

**Live demo:** [labs.shayannoorullah.tech/employees](https://labs.shayannoorullah.tech/employees/)

A Bash employee management system with Zenity dialogs, written for an Operating Systems course. Each department is stored as a plain text file, and every operation is built from standard Unix tools: `grep`, `sed`, `awk`, `printf` and file appends.

## Features

- Insert, update, delete and search records by ID or by name
- Automatic five-digit employee IDs (the lowest free number across all departments)
- CNIC check that stops duplicate records
- Transfer employees between departments, with optional salary and designation changes
- Promote employees; a new `Head-of-…` appointment retires the current head into `retired.txt` with a pension
- Removed employees are kept in `fired.txt`
- Employee counts for the whole company, all departments or one department

## Data files

| File | Holds |
| --- | --- |
| `company.txt` | Directors and department heads |
| `finance.txt`, `human_resources.txt`, `operation_management.txt`, `marketing.txt`, `information_technology.txt` | Department staff |
| `retired.txt` | Retired heads, with their pension |
| `fired.txt` | Removed employees |

Each line is `ID FirstName LastName Position Age Salary Phone CNIC Address`.

## Run it

On Linux with Zenity installed:

```bash
cd "EMPLOYEE MANAGEMENT SYSTEM USING SHELL SCRIPT"
chmod +x osproject.sh
./osproject.sh
```

## Web version

The `web/` folder is a browser edition of the same logic. It loads the text files from this repository, applies the same rules for IDs, transfers, promotions and retirements, and shows the shell command the original script would run for each change. Changes are saved in the browser only.
