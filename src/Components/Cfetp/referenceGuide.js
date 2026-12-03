// For STS tasks no TTG covers: which STS-listed reference to teach each one from, and what to look
// up in it. The STS lists references per sub-competency, not per task, so each choice is this
// app's match of the task to the closest listed reference (sometimes one listed under another
// sub-competency). `look` names the topic to find; it does not quote the publication. `note`
// says when no listed reference fits well. References are named by the start of the STS entry.
// DAFI 10-403 paragraph numbers were checked against the 17 December 2025 edition.

export const REFERENCE_GUIDE = {
  // 1.1 Personnel Development
  '1.1.1.1': [['MyVector Air Force Competencies', 'AFH 36-2647'], 'The competency self-assessment in MyVector, and how the competencies are defined and measured'],
  '1.1.1.2': [['MyVector Air Force Competencies', 'DAFI 36-2670'], 'Mentoring in MyVector (finding a mentor, building a development plan) and mentoring responsibilities in DAFI 36-2670'],
  '1.1.1.3': [['Foundational Resources'], 'The Enlisted Force Structure and "A Profession of Arms: Our Core Values," both posted on Foundational Resources'],
  '1.1.1.4': [['MyVector Air Force Competencies'], 'The Teamwork and Communication competency descriptions and their proficiency levels'],
  '1.1.1.5': [['MyVector Air Force Competencies'], 'The Teamwork and Communication competency descriptions'],
  '1.1.1.6': [['Foundational Resources'], 'The Enlisted Force Structure: leadership and followership responsibilities by tier'],
  '1.1.1.7': [['MyVector Air Force Competencies', 'AFH 36-2647'], 'The Accountability and Leadership competency descriptions (self-awareness, seeking guidance)'],
  '1.1.1.8': [['Foundational Resources'], 'The Enlisted Force Structure: the chain of command and when to use it'],
  '1.1.2.1': [['MyVector Air Force Competencies'], 'The Leadership competency at the section level: reading unit climate and mission indicators'],
  '1.1.2.2': [['MyVector Air Force Competencies'], 'The Teamwork competency: building partnerships'],
  '1.1.2.3': [['MyVector Air Force Competencies', 'Foundational Resources'], "The Communication competency, and your unit's published mission, vision, and priorities"],
  '1.1.2.4': [['MyVector Air Force Competencies', 'DAFI 36-2670'], 'The Develops People competency: giving feedback'],
  '1.1.2.5': [['DAFI 36-2670'], 'Developmental opportunities: education, training, and experience programs'],
  '1.1.3.1': [['MyVector Air Force Competencies'], 'The Develops People competency', 'The STS lists no resiliency publication. Use your installation resiliency resources alongside it.'],
  '1.1.3.2': [['DAFI 36-2670'], 'Enlisted professional military education and other developmental courses'],
  '1.1.3.3': [['MyVector Air Force Competencies', 'DAFI 36-2670'], 'Professional organizations and growth opportunities'],
  '1.1.3.4': [['AFI 38-401, Continuous Process Improvement'], 'CPI (now CI2) methods for generating and testing improvement ideas'],
  '1.1.3.5': [['MyVector Air Force Competencies'], 'The Leadership and Communication competencies: trust and open communication'],
  '1.1.3.6': [['MyVector Air Force Competencies'], 'The Teamwork competency at the flight and squadron level'],
  '1.1.4.1': [['DAFI 36-2670'], 'Development teams: their role in functional progression and succession planning'],
  '1.1.4.2': [['DAFI 36-2670'], 'Talent management and deliberate development'],
  '1.1.4.3': [['DAFI 36-2670'], 'Career field management: functional managers and working groups'],

  // 1.2 Training
  '1.2.1.1': [['DAFMAN 36-2689'], 'Trainer responsibilities: feedback to the trainee during upgrade and qualification training'],
  '1.2.1.2': [['DAFMAN 36-2689'], 'Conducting on-the-job training in the work center'],
  '1.2.1.3': [['DAFMAN 36-2689'], 'Training resources for on-the-job training (CFETP, TTGs, MTL)'],
  '1.2.1.4': [['DAFMAN 36-2689'], 'Documenting training requirements in the training system of record (TBA 2.0)'],
  '1.2.1.5': [['DAFMAN 36-2689'], 'Monitoring training progress in the training system of record'],
  '1.2.1.6': [['DAFMAN 36-2689'], 'Use of the CFETP for career progression; then the 2T0X1 CFETP Part I'],
  '1.2.1.7': [['DAFMAN 91-203'], 'Job Safety Training Outlines (JSTO): what they cover and who completes them'],
  '1.2.2.1': [['DAFMAN 36-2689'], 'Upgrade training timelines and reviewing training records against them'],
  '1.2.2.2': [['DAFMAN 36-2689'], 'Identifying training deficiencies and training plans'],
  '1.2.2.3': [['DAFMAN 36-2689'], 'Task evaluation and certification'],
  '1.2.2.4': [['DAFMAN 36-2689', 'DAFI 36-2670'], 'Supplemental and work center training events'],
  '1.2.2.5': [['DAFMAN 36-2689'], 'Unit-developed training qualifications and the DAF Form 797 (Job Qualification Standard Continuation)'],
  '1.2.2.6': [['DAFMAN 36-2689'], 'Initial work center orientation and the initial training record review'],
  '1.2.2.7': [['DAFMAN 36-2689'], 'Projecting training requirements for the work center'],
  '1.2.2.8': [['DAFMAN 36-2689'], 'Developing and maintaining the Master Task List (MTL) and Master Training Plan (MTP)'],
  '1.2.2.9': [['DAFMAN 36-2689'], 'Monitoring task proficiency and specialty training'],
  '1.2.3.1': [['DAFMAN 36-2689'], 'Training resources and equipment'],
  '1.2.3.2': [['DAFMAN 36-2689'], 'Reporting training status and needs to leadership'],
  '1.2.3.3': [['DAFMAN 36-2689'], 'Training milestones and plans'],
  '1.2.3.4': [['DAFI 20-112', 'DAFMAN 91-203'], 'Logistics Readiness quality assurance evaluations, and the safety standards for the work'],
  '1.2.3.5': [['DAFMAN 36-2689', 'DAFI 20-112'], 'Assessing training program effectiveness'],
  '1.2.3.6': [['DAFMAN 91-203'], 'Developing and maintaining the Job Safety Training Outline (JSTO)'],
  '1.2.4.1': [['DAFI 36-2670', 'DAFMAN 36-2689'], 'Career field training reviews and entry qualifications'],
  '1.2.4.2': [['DAFI 90-302', 'DAFI 20-112'], 'The inspection system (MICT, commander self-assessment, IGEMS) and the QA database'],
  '1.2.4.3': [['DAFMAN 36-2689'], 'Sharing training best practices'],
  '1.2.4.4': [['DAFMAN 36-2689', 'DAFI 36-2670'], 'Supplemental and external training sources'],
  '1.2.4.5': [['DAFI 36-2670'], 'Developmental opportunities and nomination processes (e.g., EWI, AFIT, DSD)'],

  // 1.3 Financial Management
  '1.3.1.1': [['DAFI 64-117'], 'Government Purchase Card use for work center supplies'],
  '1.3.1.2': [['DAFI 64-117'], 'Preparing and approving purchase requests'],
  '1.3.1.3': [['Joint Travel Regulations', 'DTR Part I, Passenger Movement'], 'Official travel authorizations and travel system actions', 'The 1.3 references do not cover travel systems; the JTR and DTR Part I (listed under 4.1) do.'],
  '1.3.1.4': [['DAFMAN 65-605V1', 'DAFI 24-602V2'], 'Proper use of O&M funds (DAFMAN 65-605V1) and transportation account codes (DAFI 24-602V2)'],
  '1.3.1.5': [['DAFI 64-117'], 'Reporting purchase card misuse and abuse', 'For fraud, waste, and abuse outside the GPC program, report to the Inspector General.'],
  '1.3.1.6': [['DAFMAN 65-605V1', 'DAFMAN 65-604'], 'Appropriations and what each may be used for'],
  '1.3.2.1': [['DAFMAN 65-605V1'], 'Identifying and validating requirements'],
  '1.3.2.2': [['DAFMAN 65-605V1'], 'Justifying requirements'],
  '1.3.2.3': [['DAFMAN 65-605V1'], 'The roles of the Resource Advisor and Budget Analyst'],
  '1.3.2.4': [['DAFMAN 65-605V1'], 'Unfunded requirements'],
  '1.3.2.5': [['DAFMAN 65-605V1', 'DAFPD 10-11'], 'Resolving resource shortfalls'],
  '1.3.2.6': [['DAFMAN 65-605V1'], 'Unfunded requirement justifications'],
  '1.3.2.7': [['DAFMAN 65-605V1'], 'Matching purchasing needs to funding sources'],
  '1.3.2.8': [['DAFI 64-117'], 'Required and preferred sources of supply'],
  '1.3.2.9': [['DAFI 64-117'], 'Purchase request and order documentation'],
  '1.3.3.1': [['AFI 10-201', 'DAFI 38-101'], 'Readiness reporting in DRRS (AFI 10-201) and the unit manpower document (DAFI 38-101)'],
  '1.3.3.2': [['DAFMAN 65-605V1'], 'The budget cycle and identifying shortfalls'],
  '1.3.3.3': [['DAFMAN 65-605V1'], 'Annual spend plans'],
  '1.3.3.4': [['DAFMAN 65-605V1'], 'Using execution history to forecast O&M requirements'],
  '1.3.3.5': [['DAFMAN 65-605V1'], 'Managing O&M allocations'],
  '1.3.3.6': [['DAFI 24-602V2'], 'Transportation account code (TAC) use and validation'],
  '1.3.3.7': [['DAFPD 10-11', 'DAFMAN 65-605V1'], 'Advocating for higher headquarters funding'],
  '1.3.3.8': [['DAFMAN 65-605V1'], 'Resolving funding shortfalls with other agencies'],
  '1.3.4.1': [['DAFPD 10-11'], 'Priorities for resource management and future capability requirements'],
  '1.3.4.2': [['DAFPD 10-11', 'DAFMAN 65-605V1'], 'Program Objective Memorandum (POM) inputs'],
  '1.3.4.3': [['DAFPD 10-11'], 'Prioritizing budget requirements'],

  // 2.1 Communication
  '2.1.1.1': [['Microsoft Office', 'AFH 33-337'], 'The PowerPoint and Excel help for the task at hand, and preparing slides (Tongue and Quill Chapter 10, pages 118-120)'],
  '2.1.1.2': [['AFH 33-337'], 'The FOCUS principles of effective communication (Chapter 1, pages 5-7) and the Seven Steps to Effective Communication (Chapter 2, pages 8-13)'],
  '2.1.1.3': [['AFH 33-337'], 'Plain language (page 2), bottom line up front (Chapter 6, page 54), and the BLIND and BLUF methods (Chapter 12, page 137)'],
  '2.1.1.4': [['AFH 33-337', 'AFMAN 33-326'], 'Electronic communications and social media (Chapter 12, pages 133-144)'],
  '2.1.1.5': [['AFH 33-337'], 'Air Force speaking (Chapter 10, pages 111-117)'],
  '2.1.1.6': [['MyVector Air Force Competencies', 'AFH 33-337'], 'Accepting feedback (Tongue and Quill Chapter 9, pages 104-106) and the Communication competency in MyVector'],
  '2.1.1.7': [['AFH 33-337'], 'Informative listening (Chapter 11, pages 124-126)'],
  '2.1.2.1': [['AFH 33-337'], 'Purpose and format (Chapter 3, pages 16-18) and when e-mail is the right choice (Chapter 12, page 138)'],
  '2.1.2.2': [['DAFMAN 17-1301', 'Public Law 93-579'], 'Protecting information in electronic communication, and Privacy Act information', 'OPSEC itself is governed by DAFI 10-701, which the STS does not list.'],
  '2.1.2.3': [['DAFMAN 17-1301', 'AFI 17-130'], 'Approved systems and computer security rules'],
  '2.1.2.4': [['MyVector Air Force Competencies'], 'The Communication competency: conflict management'],
  '2.1.2.5': [['AFH 33-337'], 'Start smart: planning research against a deadline (Chapter 4, page 24)'],
  '2.1.2.6': [['AFH 33-337'], 'Critical thinking and problem solving (Chapter 17, pages 230-231)'],
  '2.1.3.1': [['AFH 33-337'], 'Audience analysis (Chapter 3, pages 16-21)'],
  '2.1.3.2': [['AFH 33-337'], 'Audience analysis and tone (Chapter 3, pages 19-21)'],
  '2.1.3.3': [['AFI 17-130', 'DAFMAN 17-1301'], 'Approved alternatives when primary systems are down'],
  '2.1.3.4': [['MyVector Air Force Competencies'], 'The Communication competency: overcoming barriers'],
  '2.1.3.5': [['AFH 33-337'], 'Bottom line up front (Chapter 6, page 54) and the BLIND method (Chapter 12, page 137)'],
  '2.1.3.6': [['AFH 33-337'], 'The 30-second "elevator speech" (Chapter 3, page 16), plain language (page 2), and length (Chapter 10, page 113)'],
  '2.1.3.7': [['AFH 33-337'], 'Directive communication (Chapter 3, page 16), plain language (page 2), and e-mail keywords (Chapter 12, page 141)'],
  '2.1.3.8': [['AFH 33-337'], 'Persuasive communication (Chapter 3, page 17), evidence (Chapter 5, pages 44-45), and direct versus indirect approach (Chapter 6, pages 54-55)'],
  '2.1.4.1': [['AFH 36-2647', 'MyVector Air Force Competencies'], 'Communication at the strategic level'],
  '2.1.4.2': [['AFH 33-337'], 'Primary and secondary receivers (Chapter 3, page 19) and who gets the message (Chapter 12, pages 140-142)'],
  '2.1.4.3': [['MyVector Air Force Competencies'], 'The Communication competency: coaching others'],
  '2.1.4.4': [['AFH 33-337', 'AFMAN 33-326'], 'Editing in three passes (Chapter 8, pages 93-96) and how to give feedback (Chapter 9, pages 105-106)'],

  // 3.1 Customer Service
  '3.1.1.1': [['AFI 24-602V1', 'DAFI 24-602V2', 'AFI 24-602V4'], "The DAFI 24-602 volume for the customer's movement: passenger (V1), cargo (V2), or personal property (V4)"],
  '3.1.1.2': [['AFH 1', 'AFI 1-1'], 'Using the chain of command to elevate issues'],
  '3.1.1.3': [['AFI 24-602V1', 'DAFI 24-602V2', 'AFI 24-602V4'], 'The movement information and resources for the customer: the DAFI 24-602 volume for their movement'],
  '3.1.1.4': [['MyVector Air Force Competencies'], 'Follow-through and accountability to the customer'],
  '3.1.2.1': [['AFI 24-602V1', 'DAFI 24-602V2', 'AFI 24-602V4', 'Joint Travel Regulations'], 'The governing rule for the customer: the DAFI 24-602 volume, or the JTR for entitlements'],
  '3.1.2.2': [['AFI 38-401, Continuous Process Improvement (CPI)'], 'Root cause analysis'],
  '3.1.2.3': [['AFH 33-337'], 'Drafting basics (Chapter 8, pages 96-97) and watching your tone (Chapter 12, page 139)'],
  '3.1.2.4': [['AFH 33-337'], 'Informative and empathic listening (Chapter 11, pages 124-129)'],
  '3.1.3.1': [['MyVector Air Force Competencies'], 'Problem solving and developing courses of action'],
  '3.1.3.2': [['MyVector Air Force Competencies'], 'Negotiation and stakeholder engagement'],
  '3.1.3.3': [['MyVector Air Force Competencies'], 'Using technology to support customers'],
  '3.1.4.1': [['AFI 38-401, Continuous Process Improvement (CPI)'], 'Cross-organizational process integration'],
  '3.1.4.2': [['AFI 38-401, Continuous Process Improvement (CPI)'], 'Assessing the impact of process changes'],
  '3.1.4.3': [['MyVector Air Force Competencies'], 'The Develops People competency: coaching'],
  '3.1.4.4': [['AFI 38-401, Continuous Process Improvement (CPI)'], 'Sharing process improvements enterprise-wide'],
  '3.1.4.5': [['AFI 38-401, Continuous Process Improvement (CPI)'], 'Identifying and sharing best practices'],
  '3.1.4.6': [['AFI 38-401, Continuous Process Improvement (CPI)'], 'Presenting improvement recommendations to decision makers'],

  // 6.1 Readiness
  '6.1.1.1': [['AFI 10-405', 'DAFI 10-403'], 'Ready Airman Training requirements and deployment training for the assigned UTC'],
  '6.1.1.2': [['DAFMAN 10-406', 'AFI 10-401'], 'AFFORGEN force presentation and UTC management'],
  '6.1.1.3': [['AFI 10-250', 'DAFI 51-304', 'DODI 1342.19'], 'Individual medical readiness (AFI 10-250), powers of attorney and wills (DAFI 51-304), and family care plans (DoDI 1342.19_DAFI 36-2908)'],
  '6.1.1.4': [['DAFI 10-403', 'AFI 10-405'], 'Personnel readiness for deployment'],
  '6.1.2.1': [['AFI 10-201'], 'Reporting personnel and equipment readiness in DRRS'],
  '6.1.2.2': [['DAFMAN 10-406', 'DAFI 38-101'], 'UTC availability and how it relates to UMD authorizations'],
  '6.1.2.3': [['DAFMAN 10-406', 'AFI 10-201'], 'Posturing UTCs and assessing readiness'],
  '6.1.2.4': [['AFI 10-201'], 'Assessing mission essential tasks (METs)'],
  '6.1.3.1': [['AFI 10-201'], 'Designed operational capability (DOC) statements'],
  '6.1.3.2': [['DAFMAN 10-406', 'AFI 10-401'], 'UTC availability, the TPFDD, and UTC assessments'],
  '6.1.3.3': [['DAFMAN 10-406'], 'UTC maintenance: MISCAP, LOGDET, and MANFOR'],
  '6.1.3.4': [['AFI 10-401', 'DAFI 10-403'], 'Shortfalls, reclamas, and UIC changes'],
  '6.1.3.5': [['DAFMAN 10-406'], 'Pilot and non-pilot unit UTC responsibilities'],
  '6.1.3.6': [['DAFI 10-403'], 'Resolving deployment tasking problems'],
  '6.1.4.1': [['AFI 10-401'], 'Alternate resource pools to meet combatant command requirements'],
  '6.1.4.2': [['DAFMAN 10-406'], 'UTC development, management, and maintenance'],
  '6.1.4.3': [['DAFMAN 10-406'], 'Deciding which UTCs to posture'],
  '6.1.4.4': [['AFI 10-201'], 'Reviewing and changing the MET and METL'],
  '6.1.4.5': [['AFI 10-401', 'AFI 10-201'], 'Using MAJCOM risk assessments to recommend mitigation'],

  // 6.2 Manpower Management
  '6.2.1.1': [['DAFI 38-101'], 'The Unit Manning Document (UMD) and Unit Personnel and Manpower Roster (UPMR)'],
  '6.2.1.2': [['DAFI 38-101'], 'Organization structure and mission'],
  '6.2.1.3': [['DAFI 24-602V2', 'DAFI 38-101'], 'Workload data in CMOS: the TTGs note it feeds the 2T0 manpower standard'],
  '6.2.1.4': [['DAFI 38-101'], 'Communicating workload changes to the manpower office'],
  '6.2.2.1': [['DAFI 38-101'], 'Matching personnel to authorized positions'],
  '6.2.2.2': [['DAFI 38-101'], 'Positions and responsibilities', 'No STS reference covers duty schedules; follow your local operating instructions.'],
  '6.2.2.3': [['DAFI 38-101'], 'Manpower source documents and assigning personnel to positions'],
  '6.2.2.4': [['DAFI 38-101'], 'Mitigating manpower shortfalls'],
  '6.2.2.5': [['DAFI 38-101'], 'Realigning personnel to meet mission requirements'],
  '6.2.2.6': [['DAFI 24-602V2', 'DAFI 38-101'], 'System workload reports and validating workload'],
  '6.2.3.1': [['DAFI 38-101'], 'Positions on the UMD', 'Civilian position descriptions are governed by civilian personnel guidance the STS does not list; work with your civilian personnel office.'],
  '6.2.3.2': [['DAFI 38-101'], 'Manpower change requests (MCRs)'],
  '6.2.3.3': [['DAFI 38-101'], 'Manpower determinants and standards'],
  '6.2.3.4': [['DAFI 38-101'], 'Using system data to support manpower requests'],
  '6.2.3.5': [['DAFI 38-101'], 'Air Force Manpower Determinants (AFMD)'],
  '6.2.3.6': [['DAFI 38-101'], 'Requesting additional manpower'],
  '6.2.3.7': [['DAFI 38-101'], 'Working with stakeholders on resource challenges', 'Support agreements themselves are governed by DoD guidance the STS does not list.'],
  '6.2.3.8': [['DAFI 36-2670'], 'The functional manager role'],
  '6.2.3.9': [['DAFI 36-2670'], 'Functional management of personnel', 'Assignments are governed by personnel guidance the STS does not list.'],
  '6.2.4.1': [['DAFI 38-101'], 'Enlisted grade allocations'],
  '6.2.4.2': [['DAFI 36-2670'], 'Assignment priority plans'],
  '6.2.4.3': [['DAFI 38-101'], 'Reviewing MCRs and UMD changes'],
  '6.2.4.4': [['DAFI 36-2670'], 'Senior enlisted priority plans'],
  '6.2.4.5': [['DAFI 38-101'], 'Manpower studies and AFMD development'],
  '6.2.4.6': [['DAFI 38-101'], 'Workload factors and installation manpower allocations'],
  '6.2.4.7': [['DAFI 38-101'], 'Distributing manpower allocations'],
  '6.2.4.8': [['DAFI 38-101'], 'Validating unfunded manpower authorizations'],

  // 6.3 Mobility Operations
  '6.3.1.1': [['DAFI 10-403', 'Installation Deployment Plan'], 'DAFI 10-403 para 3.10.3 (Cargo Deployment Function work centers) and your Installation Deployment Plan'],
  '6.3.1.2': [['Installation Deployment Plan', 'DAFI 10-403'], "The mission directive and scope of operations in your Installation Deployment Plan"],
  '6.3.1.3': [['DAFI 10-403', 'Installation Deployment Plan'], 'The Personnel Deployment Function in DAFI 10-403 and your Installation Deployment Plan'],
  '6.3.1.4': [['DAFI 10-403', 'DTR Part III, Chapter 303'], 'DAFI 10-403 para 3.10.3 (CDF) and Table 3.1 (standard DSOE cargo events)'],
  '6.3.1.5': [['Installation Deployment Plan', 'DTR Part III, Mobility'], 'Contaminated cargo procedures in your Installation Deployment Plan'],
  '6.3.2.1': [['DAFI 10-403'], 'DAFI 10-403 Table 3.1: the standard DSOE cargo events from unit assembly through manifest and load'],
  '6.3.2.2': [['DAFI 10-403'], 'Cargo data in the system of record against the actual cargo offered'],
  '6.3.2.3': [['DAFI 10-403', 'DTR Part III, Chapter 303'], 'Passenger data in the system of record against the passengers offered'],
  '6.3.2.4': [['DAFI 10-403', 'DTR Part III, Chapter 303'], 'Passenger manifests and the schedule of events'],
  '6.3.3.1': [['DAFI 10-403'], 'DAFI 10-403 para 3.10.3.6: the joint inspection with the owning unit representative (DD Form 2133)'],
  '6.3.3.2': [['DAFI 10-403'], 'DAFI 10-403 para 3.10.3.6: joint inspection discrepancies and who corrects them'],
  '6.3.4.1': [['AFPAM 10-243'], 'Augmentation duty programs'],
  '6.3.4.2': [['Installation Deployment Plan', 'DAFI 10-403'], 'The Installation Deployment Officer (IDO) role in your Installation Deployment Plan and DAFI 10-403'],
};

// DAFMAN 36-2689 paragraph and page numbers are from the 31 March 2023 edition. It names the
// DAF Form 623A "or electronic equivalent"; for 2T0X1 that is TBA 2.0.
const TP = 'DAFMAN 36-2689, Training Program, 31 March 2023';

// The points to teach for a task, quoted or closely restated from the publication itself. Only
// tasks whose source was read are listed; `source` names the edition and pages.
export const REFERENCE_POINTS = {
  '2.1.1.2': [
    { source: 'AFH 33-337, The Tongue and Quill, 27 May 2015 (Change 1), Chapter 1, pages 5-7', heading: 'The five FOCUS principles', ordered: false, items: [
      'Focused: address the issue, the whole issue, and nothing but the issue. Failing to focus means answering the wrong question, answering only part of it, or adding irrelevant information.',
      'Organized: systematically present your information and ideas, so the audience understands without rereading.',
      'Clear: communicate with clarity and make each word count. Follow the rules of language, and get to the point instead of hiding it in jargon, big words, and passive voice.',
      'Understanding: understand your audience and its expectations, including their knowledge, views, and interest, and the expected format, length, due date, formality, and staffing.',
      'Supported: use logic and support to make your point; support and logic build credibility and trust.',
    ] },
    { source: 'AFH 33-337, Chapter 2, pages 8 and 13', heading: 'The Seven Steps to Effective Communication, which put FOCUS into practice', ordered: true, items: [
      'Analyze purpose and audience (Chapter 3)',
      'Research your topic (Chapter 4)',
      'Support your ideas (Chapter 5)',
      'Organize and outline (Chapter 6)',
      'Draft (Chapter 7 for writing; Chapter 11 for speaking)',
      'Edit (Chapter 8 for writing; Chapter 11 for speaking)',
      'Fight for feedback and get approval (Chapter 9)',
    ] },
  ],
  '2.1.1.1': [
    { source: 'AFH 33-337, The Tongue and Quill, 27 May 2015 (Change 1), Chapter 10, pages 118-120', heading: 'Building slides', ordered: false, items: [
      'Less is more: minimal content and lots of white space. Slides should not be self-explanatory; you fill in the detail.',
      'Use the 7 x 7 rule: no more than 7 words per line and 7 lines per slide, one thought per slide.',
      'Check spelling, and never read your slides to the audience.',
      'Use one font throughout: titles 40 point, subtitles 30, text 20-26. Left-justify text and use upper and lower case.',
      'Limit colors to 4 or 5, used the same way throughout, with good contrast; avoid red lettering and red-green or blue-red combinations.',
      'Use line graphs for trends, bar graphs to compare values, and pie charts for parts of a whole. Keep tables to 4 rows by 7 columns at most.',
      'Know one level of detail below everything on the slide, and check your organization’s required slide format.',
    ] },
  ],
  '2.1.1.3': [
    { source: 'AFH 33-337, The Tongue and Quill, 27 May 2015 (Change 1), page 2 (AFI 33-360, Table 6.3)', heading: 'Plain language: be clear, concise, and specific', ordered: false, items: [
      'Be clear: plain words, no jargon, acronyms spelled out on first use, active voice.',
      'Be concise: cut unnecessary words; one thought per sentence, about 20 words or fewer.',
      'Be specific: only what the reader must know, in words with precise meaning.',
    ] },
    { source: 'AFH 33-337, The Tongue and Quill, 27 May 2015 (Change 1), Chapter 12, page 137', heading: 'Organize the turnover with BLIND', ordered: true, items: [
      'BL: Bottom Line',
      'I: Impact on the organization',
      'N: Next steps to be taken',
      'D: Details that support the bottom line',
    ] },
  ],
  '2.1.1.4': [
    { source: 'AFH 33-337, The Tongue and Quill, 27 May 2015 (Change 1), Chapter 12, pages 138-142', heading: 'E-mail netiquette', ordered: false, items: [
      'Be clear and concise: a specific subject line, the most important information first, and ideally 24 lines or less. Spell check before sending.',
      'Watch your tone: be polite, be careful with humor and sarcasm, and never write in ALL CAPS. Never send in anger; draft it, calm down, reread.',
      'Be selective about what you send: nothing classified, Privacy Act, FOUO, or sensitive. Remember OPSEC. Some messages belong face to face.',
      'Be selective about who gets it: only those who need it, "reply all" sparingly, and permission before using large distribution lists.',
      'Check attachments and cite your sources.',
      'Use the official format: keywords such as ACTION, SIGN, COORD, INFO, or URGENT in the subject line; //SIGNED// over a plain signature block; organizational mailboxes for official business.',
      'Follow the chain of command; e-mail is easily forwarded and is a permanent record.',
    ] },
    { source: 'AFH 33-337, The Tongue and Quill, 27 May 2015 (Change 1), Chapter 12, page 143', heading: 'Social media', ordered: false, items: [
      'You are personally responsible for what you post, in all media at all times.',
      'Be honest about your unit and mission without violating OPSEC, and consider how the public could read a post.',
      'When in doubt about "funny" versus "distasteful," leave it out.',
      'Respect yourself, other Airmen, and the Air Force; a post can never be taken back.',
    ] },
  ],
  '2.1.1.5': [
    { source: 'AFH 33-337, The Tongue and Quill, 27 May 2015 (Change 1), Chapter 10, pages 112-113', heading: 'Use your voice', ordered: false, items: [
      'Rate: vary it for emphasis; too slow loses the audience.',
      'Volume: make sure the back of the room can hear you; a softer voice often adds emphasis.',
      'Pitch: vary it to avoid a monotone.',
      'Pause: pauses work like punctuation; give the audience time to digest.',
      'Articulation and pronunciation: speak distinctly and say words correctly.',
      'Length: keep it short and sweet; know what you want to say, then say it.',
    ] },
    { source: 'AFH 33-337, The Tongue and Quill, 27 May 2015 (Change 1), Chapter 10, page 114', heading: 'Control nerves and connect', ordered: false, items: [
      'Analyze your audience and check out the room beforehand.',
      'Practice, practice, practice, and memorize your introduction.',
      'Make eye contact and look for feedback; use simple, everyday language.',
      'Look sharp: appearance builds confidence and credibility.',
    ] },
  ],
  '2.1.1.6': [
    { source: 'AFH 33-337, The Tongue and Quill, 27 May 2015 (Change 1), Chapter 9, pages 104-106', heading: 'Receiving feedback', ordered: false, items: [
      'Keep an open mind and accept criticism; do not take comments personally.',
      'Tell reviewers what you want feedback on, including the big picture, not just spelling.',
      'Ask what bottom line they walked away with, and whether it was what you intended.',
      'If a reviewer has another viewpoint, ask for clarification but do not argue; decide whether it will come up again.',
      'Clarify any feedback you are unsure of; what the sender meant is not always what the receiver heard.',
    ] },
  ],
  '2.1.1.7': [
    { source: 'AFH 33-337, The Tongue and Quill, 27 May 2015 (Change 1), Chapter 11, pages 125-126', heading: 'Receiving direction: informative listening', ordered: false, items: [
      'The goal is to understand the message exactly as the sender intended it.',
      'Keep an open mind; set aside preconceptions and just listen.',
      'Listen as if you had to teach it.',
      'Take notes on main points.',
      'Repeat the content back, paraphrase it, ask for specifics, or ask for an example to confirm you understood.',
    ] },
  ],
  '2.1.2.1': [
    { source: 'AFH 33-337, The Tongue and Quill, 27 May 2015 (Change 1), Chapter 3, pages 16-18', heading: 'Choose the form by purpose and audience', ordered: false, items: [
      'Decide the purpose first: to direct, inform, persuade, or inspire.',
      'Ask how much time you have to deliver the message and to prepare it, and choose the most appropriate format.',
      'Consider when and where the audience will receive it; a long e-mail late on a Friday may not be read.',
    ] },
    { source: 'AFH 33-337, The Tongue and Quill, 27 May 2015 (Change 1), Chapter 12, page 138', heading: 'Is e-mail the right choice?', ordered: false, items: [
      'Face to face, a phone call, a letter, or a posting to a collaborative site may be more appropriate than e-mail.',
      'Some messages, such as firing or promoting, should be delivered face to face.',
    ] },
  ],
  '2.1.2.5': [
    { source: 'AFH 33-337, The Tongue and Quill, 27 May 2015 (Change 1), Chapter 4, page 24', heading: 'Start smart', ordered: false, items: [
      'Review the purpose and scope before searching, so you know where to stop.',
      'Assign yourself a deadline for gathering data, so you do not run out of time for the presentation.',
      'Get a vector from the boss on sources or knowledgeable people.',
      'Know what you already know, and guard against your own biases.',
    ] },
  ],
  '2.1.2.6': [
    { source: 'AFH 33-337, The Tongue and Quill, 27 May 2015 (Change 1), Chapter 17, pages 230-231', heading: 'Develop courses of action', ordered: true, items: [
      'Analyze the audience and the constraints.',
      'Limit the problem: state it narrowly, as a question, a need, or an infinitive phrase.',
      'Gather data and evaluate whether it is reliable.',
      'Organize it as facts, assumptions, and criteria. Criteria must let you test solutions before implementation.',
      'List possible solutions with an open mind, then test each against the criteria.',
    ] },
  ],
  '2.1.3.1': [
    { source: 'AFH 33-337, The Tongue and Quill, 27 May 2015 (Change 1), Chapter 3, pages 16-20', heading: 'Know your audience', ordered: false, items: [
      'Who will read or hear it, and what are their education, career fields, and expertise?',
      'Do they need background or explanation of terms?',
      'Is the audience motivated to hear it, and what do they think of you?',
      'Identify the primary receiver, secondary receivers, key decision makers, and gatekeepers.',
    ] },
  ],
  '2.1.3.2': [
    { source: 'AFH 33-337, The Tongue and Quill, 27 May 2015 (Change 1), Chapter 3, pages 20-21', heading: 'Adapt the message', ordered: false, items: [
      'Rank: do not let it become a barrier; be candid, direct, and respectful with everyone.',
      'Jargon: tailor it to the audience; do not overestimate their knowledge or talk down to them.',
      'Be inclusive, including with humor and visuals.',
      'Tone: how you say it matters as much as what you say.',
      'Be courteous, positive, and personal; choose the right level of formality.',
    ] },
  ],
  '2.1.3.5': [
    { source: 'AFH 33-337, The Tongue and Quill, 27 May 2015 (Change 1), Chapter 6, page 54, and Chapter 12, page 137', heading: 'Turn it into action', ordered: false, items: [
      'Put the bottom line up front, then the supporting details.',
      'For action items, use BLIND: Bottom Line, Impact, Next steps, Details.',
      'Every main point should support the purpose; cut irrelevant facts.',
    ] },
  ],
  '2.1.3.6': [
    { source: 'AFH 33-337, The Tongue and Quill, 27 May 2015 (Change 1), Chapter 3, page 16; page 2; Chapter 10, page 113', heading: 'The short version', ordered: false, items: [
      'Ask: if you had one sentence or 30 seconds, what would you say? That is your elevator speech.',
      'Use plain language, cut jargon, and spell out acronyms.',
      'Keep it short and sweet; few people tolerate a briefer who wastes their time.',
    ] },
  ],
  '2.1.3.7': [
    { source: 'AFH 33-337, The Tongue and Quill, 27 May 2015 (Change 1), Chapter 3, page 16; page 2; Chapter 12, page 141', heading: 'Giving direction', ordered: false, items: [
      'Directive communication passes on actions you expect the audience to carry out; the emphasis is clear, concise directions and expectations.',
      'Use plain, specific language so there is only one way to read it.',
      'In e-mail, use keywords (ACTION, SIGN, COORD, INFO, URGENT) and a suspense date when one applies, and state the expected action.',
    ] },
  ],
  '2.1.3.8': [
    { source: 'AFH 33-337, The Tongue and Quill, 27 May 2015 (Change 1), Chapter 3, page 17', heading: 'Persuading', ordered: false, items: [
      'Workplace persuasion needs convincing evidence put together logically; different audiences find different evidence convincing.',
    ] },
    { source: 'AFH 33-337, The Tongue and Quill, 27 May 2015 (Change 1), Chapter 5, pages 44-45', heading: 'Evidence that persuades', ordered: false, items: [
      'Definitions establish a common frame of reference.',
      'Examples: appropriate, brief, and attention-arresting, often in twos or threes.',
      'Testimony from credible, knowledgeable authorities.',
      'Statistics kept simple, rounded, and sourced; always check the assumptions behind them.',
      'Explanation through analysis, comparison, and contrast.',
    ] },
    { source: 'AFH 33-337, The Tongue and Quill, 27 May 2015 (Change 1), Chapter 6, pages 54-55', heading: 'Direct or indirect', ordered: false, items: [
      'Usually state the bottom line first (direct). With a hostile audience, consider building support first and ending with the bottom line (indirect), but use that with caution.',
    ] },
  ],
  '2.1.4.2': [
    { source: 'AFH 33-337, The Tongue and Quill, 27 May 2015 (Change 1), Chapter 3, page 19, and Chapter 12, pages 140-142', heading: 'Getting guidance to everyone', ordered: false, items: [
      'Plan for secondary receivers: people who get your message through the primary receivers.',
      'Send to those who need it; get permission before using large distribution lists.',
      'Prefer organizational mailboxes to distribution lists; each organization then manages and passes on the message.',
    ] },
  ],
  '2.1.4.4': [
    { source: 'AFH 33-337, The Tongue and Quill, 27 May 2015 (Change 1), Chapter 8, pages 93-96', heading: 'Edit in three passes', ordered: true, items: [
      'First pass, the big picture: does it answer the tasking, does the introduction state the purpose, does the conclusion show it was met, is everything relevant and complete?',
      'Second pass, paragraphs: one main point each, a topic sentence, enough support, no extra sentences.',
      'Third pass, sentences and words: read aloud, active voice, no smothered verbs, parallel lists, no misused words.',
    ] },
    { source: 'AFH 33-337, The Tongue and Quill, 27 May 2015 (Change 1), Chapter 9, pages 105-106', heading: 'Giving feedback', ordered: false, items: [
      'Be consistent, objective, and stick to what the author asked for.',
      'Separate necessary, desirable, and unnecessary changes.',
      'Be specific: mark the exact sentence, not "work on your sentence structure."',
      'Describe rather than judge; aim at the work, not the person; cover strengths and weaknesses.',
      'Focus on behavior the person can control.',
    ] },
  ],
  '3.1.2.3': [
    { source: 'AFH 33-337, The Tongue and Quill, 27 May 2015 (Change 1), Chapter 8, pages 96-97', heading: 'Drafting basics', ordered: false, items: [
      'Write in active voice.',
      'Avoid smothered verbs ("applies," not "is applicable to").',
      'Check for misspelled and commonly misused words; spell check will not catch "there" for "their."',
      'Use parallel construction in lists.',
      'Avoid redundancy.',
    ] },
    { source: 'AFH 33-337, The Tongue and Quill, 27 May 2015 (Change 1), Chapter 12, page 139', heading: 'Watch your tone', ordered: false, items: [
      'Be polite; use tact, then more tact.',
      'Be careful with humor and sarcasm; readers cannot see your face or hear your voice.',
      'Do not write in ALL CAPS; it reads as shouting.',
      'If you would not say it face to face, rewrite it.',
    ] },
  ],
  '3.1.2.4': [
    { source: 'AFH 33-337, The Tongue and Quill, 27 May 2015 (Change 1), Chapter 11, page 128', heading: 'Empathic listening: HEAR', ordered: true, items: [
      'H, Heart: commit to listening sincerely; remember the person as well as the issue.',
      'E, Emotions: look and listen for emotions as much as words.',
      'A, Avoid: avoid advice, autobiography, and evaluation; do not interrupt or change the subject.',
      'R, Reflect: reflect back meaning and feeling until the speaker feels understood.',
    ] },
    { source: 'AFH 33-337, The Tongue and Quill, 27 May 2015 (Change 1), Chapter 11, pages 125-126', heading: 'Confirm you understood', ordered: false, items: [
      'Repeat the content back, paraphrase it in your own words, ask for specifics, or ask for an example.',
      'Use the gap between speaking and thinking speed to summarize what you are hearing.',
    ] },
  ],

  // 1.2 Training, from DAFMAN 36-2689
  '1.2.1.1': [
    { source: `${TP}, paras 5.2.10.6 and 5.2.11.4, pages 41-42`, heading: 'Brief the results, not just the score', ordered: false, items: [
      'After an evaluation, brief the trainee and supervisor on the results.',
      "Name the trainee's strengths and the areas needing improvement.",
      'Document substandard performance in the training record (TBA 2.0).',
    ] },
    { source: `${TP}, para 5.2.9.21.3, page 41`, heading: 'What training feedback covers', ordered: false, items: [
      'Training-related counseling: strengths, weaknesses, attitude, areas to improve, the means to improve, and corrective action if required.',
      'Do not document disciplinary actions or behavioral counseling in the training record (T-1).',
    ] },
  ],
  '1.2.1.2': [
    { source: `${TP}, paras 5.2.7.17.1 and 5.2.10, pages 35 and 41`, heading: 'Who trains', ordered: false, items: [
      'The trainer and supervisor may be the same person, or the supervisor may assign someone else.',
      'A trainer is recommended by their supervisor, is qualified to perform the task being trained, and has completed the AF Training Course (AFTC).',
      'Trainers are selected for their experience and their ability to instruct. Put trainer and trainee on the same crew or shift unless the mission dictates otherwise.',
    ] },
    { source: `${TP}, paras 5.2.10.3-5.2.10.6, page 41`, heading: 'Trainer responsibilities', ordered: true, items: [
      'Plan, conduct, and document training.',
      'Prepare and use teaching outlines or task breakdowns, as necessary.',
      'Develop evaluation tools (an equally qualified third party may evaluate).',
      'Record task qualification when the trainee performs the task to required standards.',
      'Brief the trainee and supervisor on the evaluation results.',
    ] },
    { source: `${TP}, para 5.3.3.2, pages 44-45`, heading: 'The standard: Go', ordered: false, items: [
      'Go means the trainee can perform the task without assistance and meets local demands for accuracy, timeliness, and correct use of procedures.',
      'Go equates to 3c on the STS proficiency code key: can do all parts of the task, needs only a spot check, and knows why and when each step is needed.',
    ] },
  ],
  '1.2.1.3': [
    { source: `${TP}, para 5.1.4, page 27`, heading: 'The three training components', ordered: true, items: [
      'Job knowledge: CDCs. When no CDC is available, the trainee studies the technical references the supervisor and CFETP identify.',
      'Job proficiency: hands-on training on the job, in the tasks the work center performs.',
      'Job experience: gained during and after upgrade training, to build confidence and competence.',
    ] },
    { source: `${TP}, paras 5.2.9.2, 5.2.9.5, 5.3.3.3.1, and 5.4.5, pages 39, 46, and 48`, heading: 'Resources to train from', ordered: false, items: [
      'Use the current CFETP and supplemental publications to manage work center and individual training (T-2).',
      'Use the DAF Form 1098 and Qualification Training Packages where they apply.',
      'Support CDC task knowledge with training from the CFETP references.',
      'Where no CDC is available, knowledge training is mandatory: define evaluation criteria for each career knowledge item and document it in the journal (DAF Form 623A or TBA 2.0).',
    ] },
  ],
  '1.2.1.4': [
    { source: `${TP}, paras 5.2.9.18 and 5.3.2, pages 40 and 43`, heading: 'What goes in the record', ordered: false, items: [
      'Use Part 2 of the current CFETP (or the electronic equivalent) to identify and certify duty position qualification and skill-level upgrade requirements.',
      'An electronic record must meet the same documentation requirements as paper: dates and initials of the trainee, trainer, and task certifier.',
      'Supervisors ensure all documentation is accurate and comprehensive (T-1).',
    ] },
    { source: `${TP}, paras 5.3.3.10 and 5.3.3.11, page 48`, heading: 'Active and archived tasks', ordered: false, items: [
      'Active tasks are the ones the duty position needs; they are trained, signed off, and expected to be performed.',
      "If a task is or could be required in the current duty position, keep it active on the master training list and the member's individual training plan.",
      'Archive tasks the member was qualified on but no longer needs, to keep the history. A task does not have to be unarchived for a qualified member to conduct training on it.',
    ] },
  ],
  '1.2.1.5': [
    { source: `${TP}, para 5.2.9.21, page 41`, heading: 'Document progress at least monthly (T-2)', ordered: false, items: [
      'CDC and task progression: volume issue and completion, comprehensive review, and end-of-course score.',
      'Task certification, decertification, and recertification.',
      'Training-related counseling: strengths, weaknesses, attitude, areas to improve, means to improve, and corrective action.',
    ] },
    { source: `${TP}, paras 5.2.9.12, 5.2.9.13, and 5.2.8.30, pages 38 and 40`, heading: 'When progress slips', ordered: false, items: [
      'Document every interruption to training (leave, hospitalization, TDY).',
      'Schedule supervised training sessions when the trainee has difficulty, shown by unsatisfactory scores or task decertification, and document them.',
      'At the 24th month of upgrade training, and every 90 days after until upgrade or withdrawal, the UTM holds a progress review with the supervisor and trainee.',
    ] },
  ],
  '1.2.1.6': [
    { source: `${TP}, paras 3.2.1 and 5.1.3, pages 10-11 and 27`, heading: 'The CFETP is the road map', ordered: false, items: [
      'The CFETP is the primary document for life-cycle education and training requirements and the road map for career progression.',
      'Use it to plan, conduct, evaluate, and document training.',
      "Supervisors explain how training relates to career progression and help the trainee toward long-range career goals, not only this month's tasks.",
    ] },
    { source: `${TP}, para 3.3.2, pages 11-12`, heading: 'What each skill level requires', ordered: false, items: [
      '3-level: complete the initial skills course.',
      '5-level: CDCs (if applicable), time in training (if set by the CFM), mandatory core tasks, supervisor recommendation, and commander approval.',
      '7-level: at least SSgt; CDCs (if applicable), time in training, the 7-level craftsman course (if applicable), mandatory core tasks, supervisor recommendation, and commander approval.',
      '9-level: at least SMSgt, AFECD and CFETP requirements, supervisor recommendation, and commander approval.',
      'Core tasks not applicable or available at home station are not required for upgrade; document them with justification in the journal.',
    ] },
  ],
  '1.2.2.1': [
    { source: `${TP}, para 5.2.8.25, page 37`, heading: 'When upgrade training starts', ordered: false, items: [
      '3-level: awarded as of the technical school graduation date, unless the CFETP says otherwise.',
      '5-level upgrade: entered as of the date arrived station (ARC: on return from technical training).',
      '7-level upgrade: E-5 selectees enter on 1 September; out-of-cycle selectees on the first day of the following month; STEP promotees on the date of promotion to E-5.',
    ] },
    { source: `${TP}, paras 5.4.3, 5.2.8.30, 5.2.8.32.6, and 5.2.7.15, pages 35, 38-39, and 48`, heading: 'Timelines to check against', ordered: false, items: [
      'CDC enrollment within 45 calendar days of in-processing (60 for overseas units).',
      'Upgrade training beyond 24 months is reported as excessive; a progress review is due at month 24 and every 90 days after.',
      'The commander withdraws trainees who fail to progress and takes administrative action within 3 months.',
    ] },
  ],
  '1.2.2.2': [
    { source: `${TP}, paras 5.2.9.12 and 5.2.9.21.3, pages 40-41`, heading: 'Closing a training deficit', ordered: true, items: [
      'Spot it: unsatisfactory scores, slow CDC progress, or a decertified task.',
      'Schedule and conduct supervised training sessions.',
      'Document the weakness, the area to improve, the means to improve, and any corrective action in the journal.',
    ] },
    { source: `${TP}, para 5.2.9.11, page 40`, heading: 'Deficits from formal training', ordered: false, items: [
      'Evaluate formal course graduates to check training effectiveness.',
      "Report deficiencies through the customer service information line in the CFETP, and document them in the graduate's journal.",
    ] },
  ],
  '1.2.2.3': [
    { source: `${TP}, para 5.3.3.2 and Table 5.1, pages 44-45`, heading: 'Evaluate to the Go standard', ordered: false, items: [
      'Go: the trainee performs the task without assistance, accurately, on time for local demands, using the correct procedures.',
      'Go equates to 3c: can do all parts of the task with only a spot check, and can say why and when each step is needed.',
    ] },
    { source: `${TP}, para 5.2.11, page 42`, heading: 'Task certifiers (where the CFM requires them)', ordered: false, items: [
      'A certifier is at least an E-5 and capable of evaluating the task (T-1), and is someone other than the trainer unless an exception applies.',
      'Use established evaluation tools to judge the trainee and the training program.',
      'Brief the trainee, supervisor, and trainer on the results: strengths and areas needing improvement, documented in the record.',
    ] },
    { source: `${TP}, paras 5.3.3.6 and 5.2.12.7, pages 43 and 47`, heading: 'Recording it', ordered: false, items: [
      'The DAF Form 803 records up to six task evaluations, used when a certification needs validating or the commander directs it.',
      'The trainee acknowledges task qualification; that sign-off makes them accountable for performing the task (T-1).',
    ] },
  ],
  '1.2.2.4': [
    { source: `${TP}, paras 5.2.9.19, 5.2.8.16, and 5.2.8.17, pages 36 and 41`, heading: 'Finding training events', ordered: false, items: [
      'Screen formal and distance learning requirements annually, based on mission needs, trainee qualifications, gaps in training capability, new equipment, and turnover.',
      'The UTM identifies training resources, coordinates with other units and training providers, and helps screen and prioritize annual and out-of-cycle requests, including supplemental training.',
    ] },
    { source: `${TP}, para 4.3.1, page 14`, heading: 'Where formal courses are listed', ordered: false, items: [
      'The Education and Training Course Announcements (ETCA), reached through the AF Portal, lists formal and ancillary courses with reporting instructions and funding information.',
    ] },
  ],
  '1.2.2.5': [
    { source: `${TP}, para 5.3.3.5, page 47`, heading: 'The DAF Form 797', ordered: false, items: [
      'The 797 continues CFETP Part 2. It defines locally assigned duty position and deployment UTC requirements that Part 2 does not include.',
      'Keep a master copy with the work center master task list; place the 797 in the records of each person who performs that duty.',
      'If you build one all-inclusive 797 for the work center, circle only the tasks that apply to each individual.',
    ] },
    { source: `${TP}, paras 3.3.2.2 and 5.2.9.3.2, pages 12 and 39`, heading: 'Local tasks', ordered: false, items: [
      'Supervisors may identify and standardize local tasks for upgrade.',
      'Locally developed tasks on a 797 go on the master task list.',
    ] },
  ],
  '1.2.2.6': [
    { source: `${TP}, paras 5.2.9.11 and 5.3.3.3.2, pages 40 and 46`, heading: 'The initial evaluation, within 60 calendar days (120 for ARC)', ordered: true, items: [
      'Review every previously certified task against the work center master task list.',
      'Identify the tasks the new duty position needs and remove those that do not apply. Do not remove the initials and dates of previously certified tasks.',
      'Confirm the member is still qualified on certified tasks. Where they are not, train and recertify.',
      'For a formal course graduate, check the training worked and report deficiencies through the CFETP customer service line.',
      'Record the initial evaluation in the journal and keep it until PCS or PCA.',
    ] },
    { source: `${TP}, paras 5.2.8.8 and 5.2.8.10, page 36`, heading: "The UTM's part", ordered: false, items: [
      'The UTM interviews newly assigned members within 30 calendar days to set training status and CDC enrollment.',
      'Trainees entering upgrade training for the first time get a UTM trainee orientation within 60 calendar days of assignment.',
    ] },
  ],
  '1.2.2.7': [
    { source: `${TP}, paras 5.2.9.19, 5.2.9.4, and 5.2.7.12, pages 34, 39, and 41`, heading: 'Projecting training requirements', ordered: false, items: [
      'Screen formal and distance learning requirements annually against work center mission requirements, trainee qualifications, gaps in training capability, new equipment, and personnel turnover.',
      'Plan and schedule training around operational and deployment requirements, the people assigned, and equipment availability.',
      'Integrate training with day-to-day operations, allowing for trainer and equipment availability and training opportunities.',
    ] },
  ],
  '1.2.2.8': [
    { source: `${TP}, paras 5.2.9.3 and 5.2.7.18, pages 35 and 39`, heading: 'One master task list per work center', ordered: false, items: [
      'It must give 100 percent task coverage of the duty position requirements, and is reviewed annually.',
      'At a minimum: all CFETP or JQS day-to-day duty position tasks, core tasks, contingency tasks, Cross Utilization Training tasks, and additional duties the work center performs.',
      'Add locally developed tasks from the DAF Form 797.',
      'Identify duty position qualification tasks, deployment UTC tasks, and skill-level upgrade requirements.',
      'Core tasks not applicable or available at home station are not required for upgrade.',
    ] },
  ],
  '1.2.2.9': [
    { source: `${TP}, paras 5.3.3.7 and 5.2.9.5, pages 39 and 47-48`, heading: 'Recurring and special certification', ordered: false, items: [
      'Use the DAF Form 1098 for tasks that need recurring training or evaluation, or special certification.',
      'For tasks requiring certification, it stays in the record until superseded or no longer required (T-1).',
    ] },
    { source: `${TP}, para 5.3.3.3.2.5, page 47`, heading: 'Decertify when proficiency is lost', ordered: true, items: [
      'When a member is unqualified on a previously certified task for their duty position, remove the certification (delete it in TBA 2.0).',
      'Enter the reason for decertification in the journal.',
      'Retrain, then recertify.',
    ] },
  ],
  '1.2.3.1': [
    { source: `${TP}, paras 5.2.9.20, 5.2.8.16, 5.2.7.14, and 5.2.8.32.8, pages 35-36, 39, and 41`, heading: 'Getting training resources', ordered: false, items: [
      'Supervisors recommend training improvements to the UTM and commander.',
      'The UTM identifies training resources and coordinates training with other units and providers.',
      'The commander budgets and allocates resources to support training.',
      'Capability issues, such as too few trainers for the trainees or an equipment shortage, are part of the monthly training metrics brief, so raise them.',
    ] },
  ],
  '1.2.3.2': [
    { source: `${TP}, paras 5.2.9.10 and 5.2.9.20, pages 40-41`, heading: 'Reporting to leadership', ordered: false, items: [
      'Provide training updates and recommend improvements to the UTM and commander.',
      'At least one supervisor or training monitor from each work center attends the quarterly unit training meeting (T-2).',
    ] },
    { source: `${TP}, para 5.2.8.32, pages 38-39`, heading: 'What the commander sees monthly', ordered: false, items: [
      'People in training by training status code and skill level.',
      'Formal school cancellations, reschedules, and no-shows; CDC pass rates.',
      'Withdrawals from training, trainees beyond 24 months, and progress review results.',
      'Capability issues: trainer-to-trainee imbalance, equipment shortages.',
    ] },
  ],
  '1.2.3.3': [
    { source: `${TP}, para 5.1.3, page 27`, heading: 'Short-term goals and the long view', ordered: false, items: [
      "The supervisor plans specific short-term, mission-related goals for the trainee, and also helps them toward long-range career objectives.",
    ] },
    { source: `${TP}, paras 5.2.9.21, 5.2.8.30, and 5.3.3.8, pages 38, 41, and 48`, heading: 'Checking progress against the plan', ordered: false, items: [
      'Document progress at least monthly: CDC and task progression, certifications, and training counseling.',
      'The DAF Form 1320a training chart organizes, schedules, and records training goals and qualifications.',
      'At month 24 of upgrade training, and every 90 days after, the UTM, supervisor, and trainee hold a progress review.',
    ] },
  ],
  '1.2.3.5': [
    { source: `${TP}, paras 5.2.8.2, 5.2.8.32.10, and 5.2.7.4, pages 34-35 and 39`, heading: 'Measuring whether training works', ordered: false, items: [
      'Identify training key performance indicators that show success or areas to improve against the mission.',
      'Units set their own metrics beyond the required ones, such as certifications and special qualifications.',
      'Self-inspections and staff assistance visits should be deep enough to find both outstanding programs and shortfalls in duty position, task qualification, and expeditionary training.',
    ] },
    { source: `${TP}, paras 5.3.3.6 and 5.2.9.22, pages 41 and 47`, heading: 'Evidence to review', ordered: false, items: [
      'DAF Form 803 task evaluations validate that certifications hold up.',
      "Field evaluation questionnaires, sent 4 to 6 months after a graduate's course, use the initial evaluation to judge formal training.",
    ] },
  ],
  '1.2.4.1': [
    { source: `${TP}, paras 3.2.1.4, 3.2.3, and 3.1.2.3.5.6, pages 10-11`, heading: 'Feeding back on career field training', ordered: false, items: [
      'Send recommended changes, additions, or deletions to a published CFETP to the MAJCOM functional manager for the specialty.',
      'The STRT and U&TW set training requirements and the mix of formal and on-the-job training for each skill level; the CFM reviews the CFETP annually.',
    ] },
    { source: `${TP}, paras 5.2.9.11 and 5.2.9.22, pages 40-41`, heading: 'Feedback on graduates', ordered: false, items: [
      'Report formal-training deficiencies found at the initial evaluation through the CFETP customer service information line.',
      'Complete AETC field evaluation questionnaires and field interviews when asked.',
    ] },
  ],
  '1.2.4.4': [
    { source: `${TP}, paras 5.2.8.16, 5.2.8.17, and 5.2.8.18, page 36`, heading: 'Working through the UTM', ordered: false, items: [
      'The UTM identifies resources and coordinates training with other units and training providers.',
      'The UTM helps screen and prioritize annual and out-of-cycle requests, including supplemental training.',
      'Formal training requests are coordinated through the commander, MPF, MAJCOM functional manager, and training managers as appropriate.',
    ] },
    { source: `${TP}, paras 4.11 and 5.2.11.6.2, pages 24 and 42`, heading: 'Contract and special training', ordered: false, items: [
      'Special training, including contract or commercial courses, is used when regular programs cannot meet a requirement; AETC manages it.',
      'When qualification comes from contractor-provided training without documentation, a supervisor or trainer who has completed the AFTC may document the task qualification.',
    ] },
  ],
};

